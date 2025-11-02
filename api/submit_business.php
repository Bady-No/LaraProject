<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

// استلام JSON من الواجهة
$input = file_get_contents('php://input');
$data = json_decode($input, true);

// التحقق من أن البيانات صالحة
if (!$data || !isset($data['businessName']) || !isset($data['category'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => '❌ لم يتم استلام بيانات صالحة.']);
    exit;
}

// إعداد الاتصال بقاعدة البيانات
$host = 'localhost';
$dbname = 'larache_guide';
$username = 'root';
$password = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
    ]);

    // إنشاء الجدول إن لم يكن موجودًا
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS businesses (
            id INT AUTO_INCREMENT PRIMARY KEY,
            business_name VARCHAR(255),
            category VARCHAR(100),
            description TEXT,
            contact_info VARCHAR(255),
            address VARCHAR(255),
            maps_link VARCHAR(500),
            website VARCHAR(255),
            plan VARCHAR(50),
            verified TINYINT(1) DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // إدخال البيانات
    $stmt = $pdo->prepare("
        INSERT INTO businesses (business_name, category, description, contact_info, address, maps_link, website, plan)
        VALUES (:business_name, :category, :description, :contact_info, :address, :maps_link, :website, :plan)
    ");

    $stmt->execute([
        ':business_name' => $data['businessName'] ?? '',
        ':category' => $data['category'] ?? '',
        ':description' => $data['description'] ?? '',
        ':contact_info' => $data['contactInfo'] ?? '',
        ':address' => $data['address'] ?? '',
        ':maps_link' => $data['googleMapsLink'] ?? '',
        ':website' => $data['website'] ?? '',
        ':plan' => $data['plan'] ?? 'monthly'
    ]);

    echo json_encode([
        'success' => true,
        'message' => '✅ تم استلام المعلومات بنجاح! سيتم مراجعة الطلب والتواصل معك خلال 24 ساعة.'
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => '⚠️ خطأ في قاعدة البيانات: ' . $e->getMessage()
    ]);
}
?>
