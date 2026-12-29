<?php
// Deploys to /woodwork/includes/otp_limit.php. Every handler that sends a
// verification code asks here first. Phone and email codes are counted apart,
// so a customer who is stopped on one can still use the other.
declare(strict_types=1);

// [requests, seconds]. Mobile customers share carrier addresses, so that limit is loose.
const OTP_LIMITS = [
    'phone' => [[6, 1800], [10, 86400]],
    'address' => [[30, 3600], [100, 86400]],
    'total' => [[200, 86400]],
];

function otpLimitTable(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_otp_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        channel VARCHAR(10) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        address VARCHAR(32) NOT NULL,
        created_at INT NOT NULL,
        KEY idx_phone (channel, phone, id),
        KEY idx_address (channel, address, id),
        KEY idx_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/** One IPv6 customer owns a whole /64, so only that part counts. Forwarding headers can be forged and are ignored. */
function otpLimitAddress(string $ip): string
{
    $packed = @inet_pton($ip);
    if ($packed === false) return 'unknown';
    return bin2hex(strlen($packed) === 16 ? substr($packed, 0, 8) : $packed);
}

/**
 * Counts one code request, or refuses it.
 * @return array{wait:int, reason:string}|null null when the code may be sent
 */
function otpLimitTake(PDO $pdo, string $channel, string $phone): ?array
{
    otpLimitTable($pdo);
    $lock = "CONCAT(LEFT(DATABASE(), 50), '.otp_limit')";
    // Without the lock, parallel requests could all pass before any is counted.
    if ((int) $pdo->query("SELECT GET_LOCK($lock, 5)")->fetchColumn() !== 1) {
        throw new RuntimeException('OTP limit is busy');
    }
    try {
        $now = time();
        $address = otpLimitAddress((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
        $pdo->prepare('DELETE FROM woodwork_otp_requests WHERE created_at <= ?')->execute([$now - 86400]);
        $filters = ['phone' => ' AND phone = ?', 'address' => ' AND address = ?', 'total' => ''];
        $values = ['phone' => [$phone], 'address' => [$address], 'total' => []];
        $blocked = null;
        foreach (OTP_LIMITS as $reason => $rules) {
            foreach ($rules as $rule) {
                $find = $pdo->prepare('SELECT created_at FROM woodwork_otp_requests WHERE channel = ?' . $filters[$reason] . ' ORDER BY id DESC LIMIT 1 OFFSET ' . ($rule[0] - 1));
                $find->execute(array_merge([$channel], $values[$reason]));
                $oldest = $find->fetchColumn();
                $wait = $oldest === false ? 0 : (int) $oldest + $rule[1] - $now;
                if ($wait > 0 && (!$blocked || $wait > $blocked['wait'])) {
                    $blocked = ['wait' => $wait, 'reason' => $reason];
                }
            }
        }
        if ($blocked) {
            if ($blocked['reason'] === 'total') error_log("otp_limit: daily $channel cap reached");
            return $blocked;
        }
        $pdo->prepare('INSERT INTO woodwork_otp_requests (channel, phone, address, created_at) VALUES (?, ?, ?, ?)')
            ->execute([$channel, $phone, $address, $now]);
        return null;
    } finally {
        $pdo->query("SELECT RELEASE_LOCK($lock)")->fetchColumn();
    }
}

function otpLimitDuration(int $seconds, bool $arabic): string
{
    $hours = $seconds > 5400;
    $n = max(1, (int) ceil($seconds / ($hours ? 3600 : 60)));
    if (!$arabic) return $n . ($hours ? ' hour' : ' minute') . ($n === 1 ? '' : 's');
    if ($n === 1) return $hours ? 'ساعة واحدة' : 'دقيقة واحدة';
    if ($n === 2) return $hours ? 'ساعتين' : 'دقيقتين';
    if ($n <= 10) return $n . ($hours ? ' ساعات' : ' دقائق');
    return $n . ($hours ? ' ساعة' : ' دقيقة');
}

function otpLimitText(array $blocked, bool $arabic, bool $offerEmail): string
{
    $wait = otpLimitDuration($blocked['wait'], $arabic);
    if ($arabic) {
        $why = [
            'phone' => 'طلبت رمز التحقق عدة مرات.',
            'address' => 'وصلتنا طلبات كثيرة من شبكة الإنترنت التي تستخدمها.',
            'total' => 'وصلت خدمة إرسال الرموز إلى حدها اليومي.',
        ];
        return $why[$blocked['reason']] . ' حاول مرة أخرى بعد ' . $wait . '.' . ($offerEmail ? ' ويمكنك الآن استلام الرمز على بريدك الإلكتروني.' : '');
    }
    $why = [
        'phone' => 'You asked for a code several times.',
        'address' => 'We received many requests from your internet connection.',
        'total' => 'The code service reached its daily limit.',
    ];
    return $why[$blocked['reason']] . ' Try again in ' . $wait . '.' . ($offerEmail ? ' You can receive the code by email now.' : '');
}

/** @return array{phone:int, email:int} codes requested in the last 24 hours */
function otpLimitUsage(PDO $pdo): array
{
    otpLimitTable($pdo);
    $find = $pdo->prepare('SELECT channel, COUNT(*) FROM woodwork_otp_requests WHERE created_at > ? GROUP BY channel');
    $find->execute([time() - 86400]);
    $used = $find->fetchAll(PDO::FETCH_KEY_PAIR);
    return ['phone' => (int) ($used['phone'] ?? 0), 'email' => (int) ($used['email'] ?? 0)];
}
