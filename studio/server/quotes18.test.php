<?php
// php studio/server/quotes18.test.php: amounts, totals and approval rules, no database.
declare(strict_types=1);
define('SINDIAN_STUDIO_REQUESTS', true);
define('SINDIAN_STUDIO_ADMIN', true);
require __DIR__ . '/requests18.php';
require __DIR__ . '/quotes18.php';
require __DIR__ . '/quote_access18.php';
$checks = 0;
$same = static function ($a, $b) use (&$checks) {
    $checks++;
    if ($a !== $b) {
        throw new RuntimeException(var_export([$a, $b], true));
    }
};
foreach (['' => null, ' ' => null, '0' => 0.0, '12' => 12.0, '1250.5' => 1250.5, '1,250.50' => 1250.5, '٢٥٫٥' => 25.5, '1٬250' => 1250.0, '0.125' => 0.13] as $text => $amount) {
    $same(studioQuoteAmount((string) $text), $amount);
}
foreach (['1,5', '-5', 'abc', '1e3', '12,34', '1.2.3', '99999999', '5 ر.ع'] as $text) {
    try {
        $same('accepted', studioQuoteAmount($text));
    } catch (StudioRequestInvalid $error) {
        $checks++;
    }
}
$same(studioQuoteAmount(['1']), null);
$line = static function (string $item, $amount): array {
    return ['item' => $item, 'details' => '', 'amount' => $amount];
};
$same(studioQuoteLines([['key' => 'wood', 'ar' => 'خشب', 'en' => 'Wood', 'amount' => 10.005], ['key' => 'glass_not_priced', 'ar' => 'زجاج', 'en' => 'Glass', 'amount' => 0.0]]),
    [$line('خشب', 10.01), $line('زجاج', null)]);
$fit = static function (string $key, string $ar, float $amount = 0.0): array {
    return ['key' => $key, 'ar' => $ar, 'en' => '', 'amount' => $amount];
};
$same(studioQuoteLines([$fit('fit_hob_gas_not_priced', 'موقد'), $fit('fit_oven', 'فرن', 150), $fit('fit_bin_not_priced', 'سلة'), $fit('fittings_included', 'ضمن السعر') + ['details' => 'درج']]),
    [['item' => 'تجهيزات إضافية', 'details' => 'موقد، سلة', 'amount' => null], $line('فرن', 150.0), ['item' => 'ضمن السعر', 'details' => 'درج', 'amount' => 0.0, 'included' => true]]);
$same(studioQuoteTotal([$line('أ', 0.1), $line('ب', 0.2)], 0.1), 0.2);
$same(studioQuoteProblem([], 0.0), 'empty');
$same(studioQuoteProblem([$line('أ', null)], 0.0), 'unpriced');
$same(studioQuoteProblem([$line('', 5.0)], 0.0), 'unnamed');
$same(studioQuoteProblem([$line('أ', 5.0)], 5.0), 'total');
$same(studioQuoteProblem([$line('أ', 9999999.0), $line('ب', 1.0)], 0.0), 'amount');
$same(studioQuoteProblem([$line('أ', 5.0), $line('مجاني', 0.0)], 1.0), '');
$form = studioQuoteForm(['item' => ['باب <b>', '', ''], 'details' => ['', 'تفصيل', ''], 'amount' => ['5', '', ''], 'discount' => '', 'note' => 'x']);
$same($form, ['lines' => [['item' => 'باب b', 'details' => '', 'amount' => 5.0], ['item' => '', 'details' => 'تفصيل', 'amount' => null]], 'discount' => 0.0, 'note' => 'x']);

$quote = static function (array $details): array {
    return ['details' => json_encode($details)];
};
$customer = ['id' => 7, 'phone' => '91234567'];
$same(quoteAccessOwns($customer, $quote(['_customer_phone' => '91234567'])), true);
$same(quoteAccessOwns($customer, $quote(['_customer_phone' => '+968 9123 4567'])), true);
$same(quoteAccessOwns($customer, $quote(['customer_phone' => '91234567'])), true);
$same(quoteAccessOwns($customer, $quote(['_customer_phone' => '91234568'])), false);
$same(quoteAccessOwns($customer, $quote(['_customer_phone' => '+97191234567'])), false);
$same(quoteAccessOwns($customer, ['user_id' => 7, 'details' => '{}']), false);
$same(quoteAccessOwns(['id' => 7, 'phone' => ''], $quote(['_customer_phone' => ''])), false);
$same(quoteAccessOwns(null, $quote(['_customer_phone' => '91234567'])), false);
$secret = str_repeat('a', 64);
$sign = quoteAccessSign($secret, 'WW-1', 1900000000);
$same(strlen($sign), 64);
$same($sign === quoteAccessSign($secret, 'WW-2', 1900000000), false);
$same($sign === quoteAccessSign($secret, 'WW-1', 1900000001), false);
$same($sign === quoteAccessSign(str_repeat('b', 64), 'WW-1', 1900000000), false);
echo "Passed: $checks quote checks\n";
