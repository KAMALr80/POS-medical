<?php

namespace App\Services;

/**
 * Understands what a barcode scanner returned:
 *
 *  1. GS1 2D code (DataMatrix / QR) printed on Indian medicine packs — carries
 *     (01) GTIN, (17) expiry YYMMDD, (10) batch/lot, (21) serial. Accepts both the
 *     "(01)0890...(17)270228(10)AB123" human form and the raw form with GS (\x1D) separators,
 *     with or without a symbology prefix such as "]d2", "]Q3" or "]C1".
 *  2. MediPOS batch label — "MPB" + batch id (e.g. MPB000123), printed at stock-in.
 *  3. Anything else — a plain product barcode (EAN-13 / UPC / Code-128) or SKU.
 */
class ScanCode
{
    public const GS = "\x1D";

    /** AI => fixed length (null = variable, ends at GS or end of data) */
    private const AIS = ['00' => 18, '01' => 14, '02' => 14, '10' => null, '11' => 6, '15' => 6, '17' => 6, '21' => null, '30' => null, '240' => null];

    public string $raw;
    public string $type = 'barcode';    // gs1 | batch_label | barcode
    public ?string $gtin = null;
    public ?string $batchNo = null;
    public ?string $expiry = null;      // Y-m-d
    public ?string $serial = null;
    public ?int $batchId = null;

    public static function parse(string $code): self
    {
        $s = new self;
        $s->raw = $code = trim($code);

        if (preg_match('/^MPB0*(\d+)$/i', $code, $m)) {
            $s->type = 'batch_label';
            $s->batchId = (int) $m[1];

            return $s;
        }

        $data = preg_replace('/^\][A-Za-z]\d/', '', $code); // symbology identifier
        $fields = str_contains($data, '(') ? self::parseBracketed($data) : self::parseRaw($data);

        if ($fields && isset($fields['01'])) {
            $s->type = 'gs1';
            $s->gtin = $fields['01'];
            $s->batchNo = isset($fields['10']) ? strtoupper(trim($fields['10'])) : null;
            $s->serial = $fields['21'] ?? null;
            $s->expiry = isset($fields['17']) ? self::yymmdd($fields['17']) : null;
        }

        return $s;
    }

    /**
     * Possible batch numbers. Keyboard-wedge scanners often drop the invisible GS separator, so a
     * variable-length batch (10) can swallow a following serial (21…) or expiry (17YYMMDD). We try the
     * full value first, then the value cut before each such AI.
     */
    public function batchCandidates(): array
    {
        if (! $this->batchNo) {
            return [];
        }
        $out = [$this->batchNo];
        if (preg_match_all('/(?=(21|17\d{6}|11\d{6}))/', $this->batchNo, $m, PREG_OFFSET_CAPTURE)) {
            foreach ($m[0] as [, $pos]) {
                if ($pos > 0) {
                    $out[] = substr($this->batchNo, 0, $pos);
                }
            }
        }

        return array_values(array_unique($out));
    }

    /** Codes a product's barcode column could hold for this GTIN (GTIN-14 → EAN-13 / UPC-A). */
    public function barcodeCandidates(): array
    {
        if (! $this->gtin) {
            return [$this->raw];
        }
        $g = $this->gtin;
        $c = [$g];
        if (str_starts_with($g, '0')) {
            $c[] = substr($g, 1);           // EAN-13
        }
        if (str_starts_with($g, '00')) {
            $c[] = substr($g, 2);           // UPC-A
        }

        return $c;
    }

    private static function parseBracketed(string $d): ?array
    {
        if (! preg_match_all('/\((\d{2,4})\)([^(]*)/', $d, $m, PREG_SET_ORDER)) {
            return null;
        }
        $out = [];
        foreach ($m as [, $ai, $val]) {
            $out[$ai] = trim($val, self::GS.' ');
        }

        return $out;
    }

    private static function parseRaw(string $d): ?array
    {
        if (! preg_match('/^(01|02)\d{14}/', $d)) {
            return null; // not GS1 (a plain EAN-13 is only 13 digits)
        }
        $out = [];
        $i = 0;
        $len = strlen($d);
        while ($i < $len) {
            if ($d[$i] === self::GS) {
                $i++;

                continue;
            }
            $ai = null;
            foreach (self::AIS as $k => $_) {
                if (substr($d, $i, strlen($k)) === (string) $k) {
                    $ai = (string) $k;
                    break;
                }
            }
            if ($ai === null) {
                break; // unknown AI — stop rather than guess
            }
            $i += strlen($ai);
            $fixed = self::AIS[$ai];
            if ($fixed) {
                $out[$ai] = substr($d, $i, $fixed);
                $i += $fixed;
            } else {
                $end = strpos($d, self::GS, $i);
                $end = $end === false ? min($len, $i + 20) : $end;
                $out[$ai] = substr($d, $i, $end - $i);
                $i = $end;
            }
        }

        return $out ?: null;
    }

    /** GS1 dates: YYMMDD, DD=00 means last day of the month. */
    private static function yymmdd(string $v): ?string
    {
        if (! preg_match('/^(\d{2})(\d{2})(\d{2})$/', $v, $m) || (int) $m[2] < 1 || (int) $m[2] > 12) {
            return null;
        }
        $year = 2000 + (int) $m[1];
        $date = \Carbon\Carbon::create($year, (int) $m[2], 1);

        return ((int) $m[3] === 0 ? $date->endOfMonth() : $date->setDay((int) $m[3]))->toDateString();
    }
}
