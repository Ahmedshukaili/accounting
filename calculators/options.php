<?php
// Deploys to /woodwork/includes/design_options.php.
// The settings the calculators and the design studio share: limits, defaults,
// the saved rate each studio finish uses, finish names, and what customers see.
// Rates stay in woodwork_settings.pricing_all, which both already read.
// Until an admin saves the settings page, every value equals the former behaviour.

const DESIGN_OPTIONS_KEY = 'design_options';
const DESIGN_KINDS = [
    'kitchen' => ['section' => 'kitchen', 'work' => 'kitchen', 'ar' => 'المطابخ', 'en' => 'Kitchens'],
    'closet' => ['section' => 'cabinet', 'work' => 'cabinet', 'ar' => 'الخزائن', 'en' => 'Wardrobes'],
    'interior-door' => ['section' => 'interior_door', 'work' => 'interior_door', 'ar' => 'الأبواب الداخلية', 'en' => 'Interior doors'],
    'exterior-door' => ['section' => 'exterior_door', 'work' => 'exterior_door', 'ar' => 'الأبواب الرئيسية', 'en' => 'Entrance doors'],
];
const DESIGN_DEPTHS = [40, 45, 50, 55, 60, 65];
const DESIGN_SHAPES = ['straight', 'L', 'U'];

/** Finish lists of the studio, in its order. The build checks them against materials.js and doors.js. */
function designCatalogue(): array
{
    return [
        'woods' => [
            ['جوز ديجون الطبيعي', 'Natural Dijon Walnut', '#986443'],
            ['بلوط هاليفاكس الطبيعي', 'Natural Halifax Oak', '#cca474'],
            ['بلوط هاليفاكس التبغي', 'Tobacco Halifax Oak', '#734a37'],
            ['عاجي مطفي', 'Ivory matte', '#ebe5d8'],
            ['فحمي مطفي', 'Charcoal matte', '#434443'],
            ['مريمي مطفي', 'Sage matte', '#929c88'],
            ['بلوط هاملتون الطبيعي', 'Natural Hamilton Oak', '#b9844e'],
            ['بلوط كوربريدج الطبيعي', 'Natural Corbridge Oak', '#bf9968'],
            ['بلوط فيتشنزا', 'Vicenza Oak', '#dec59e'],
            ['بلوط كاسيلا الطبيعي', 'Natural Casella Oak', '#d8b88e'],
            ['جوز لينكولن', 'Lincoln Walnut', '#744837'],
            ['بلوط باردولينو الطبيعي', 'Natural Bardolino Oak', '#c39c74'],
            ['آش إشبيلية', 'Sevilla Ash', '#c9a985'],
            ['أكاسيا ليكلاند الفاتح', 'Light Lakeland Acacia', '#e7cca8'],
            ['بلوط كندال الطبيعي', 'Natural Kendal Oak', '#b98a56'],
            ['بلوط هنتون الداكن', 'Dark Hunton Oak', '#5d483c'],
            ['جوز كاريني الطبيعي', 'Natural Carini Walnut', '#985f41'],
            ['بلوط هاليفاكس البني', 'Brown Halifax Oak', '#885c3c'],
            ['بلوط سانتا في العتيق', 'Vintage Santa Fe Oak', '#ad7e5c'],
        ],
        'stones' => [
            ['سيراميك أبيض حريري', 'Silk white ceramic', '#f3eee7'],
            ['جرانيت أسود مرقّط', 'Black granite', '#2a292b'],
            ['جرانيت رمادي ملحي', 'Salt grey granite', '#999593'],
            ['بورسلان كالاكاتا', 'Calacatta porcelain', '#edeae1'],
            ['كوارتز لؤلؤي', 'Pearl quartz', '#e0dcd4'],
            ['رخام أخضر', 'Green marble', '#23463e'],
            ['رخام كرارا', 'Carrara marble', '#dddfe0'],
            ['تيرازو رملي', 'Sand terrazzo', '#d8bda1'],
            ['خرسانة مصقولة', 'Polished concrete', '#a49e94'],
        ],
        'doors' => [
            ['جوز أمريكي', 'American walnut', '#805038'],
            ['بلوط أبيض', 'White oak', '#cfad7d'],
            ['تيك (ساج)', 'Teak', '#ab713e'],
            ['ماهوجني', 'Mahogany', '#903f2a'],
            ['زان', 'Beech', '#dca579'],
            ['آش', 'Ash', '#e3c599'],
            ['ميرنتي', 'Meranti', '#ae664d'],
            ['صنوبر', 'Pine', '#e2b66f'],
            ['كرز', 'Cherry', '#bc7550'],
        ],
        'patterns' => [
            ['حشوات', 'Panels'], ['عروق متعاكسة', 'Chevron'], ['معيّنات', 'Diamonds'], ['مخدّد', 'Fluted'],
            ['إسلامي · نجمة ثمانية', 'Islamic · Eight-point star'], ['إسلامي · مشربية', 'Islamic · Mashrabiya'],
            ['كلاسيكي · قوس', 'Classic · Arch'], ['كلاسيكي · ميدالية', 'Classic · Medallion'], ['سادة', 'Plain'],
        ],
        'tints' => [['شفاف', 'Clear'], ['مصنفر', 'Frosted'], ['برونزي', 'Bronze']],
    ];
}

/** The studio lists wardrobe finishes in this order, and saves the position. */
function designClosetOrder(): array
{
    return [0, 1, 8, 4, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
}

/**
 * The sizes the studio can draw, in centimetres. Its drawings and 3D parts are
 * built for these ranges, so the shared limits apply to it only inside them.
 */
function designDrawn(string $kind): array
{
    return [
        'kitchen' => ['length' => [180, 650], 'length2' => [140, 500], 'length3' => [140, 500], 'height' => [200, 320], 'island_length' => [90, 300], 'island_width' => [60, 140]],
        'closet' => ['length' => [100, 450], 'length2' => [100, 450], 'length3' => [100, 450], 'height' => [150, 340], 'doors' => [1, 40]],
        'interior-door' => ['width' => [70, 180], 'height' => [200, 340]],
        'exterior-door' => ['width' => [90, 300], 'height' => [200, 340]],
    ][$kind];
}

/** One size limit, in centimetres, and one starting design for both the calculator and the studio. */
function designDefaults(): array
{
    return [
        'version' => 3,
        // The company details in the watermark on every drawing.
        'mark' => ['site' => 'khashabsindian.com', 'phones' => ['96022880', '91100069']],
        'limits' => [
            'kitchen' => ['length' => [50, 2000], 'length2' => [50, 2000], 'length3' => [50, 2000], 'height' => [50, 400], 'island_length' => [50, 600], 'island_width' => [40, 250]],
            'closet' => ['length' => [50, 2000], 'length2' => [50, 2000], 'length3' => [50, 2000], 'height' => [50, 400], 'doors' => [1, 40]],
            // null keeps the door limits saved by the former settings page.
            'interior-door' => null,
            'exterior-door' => null,
        ],
        'defaults' => [
            'kitchen' => ['shape' => 'straight', 'depth' => 60],
            'closet' => ['shape' => 'straight', 'depth' => 50],
        ],
        'map' => [
            'kitchen' => [
                'tone' => array_replace(array_fill(0, 19, 'plywood'), [3 => 'mdf', 4 => 'mdf', 5 => 'mdf']),
                'custom' => 'plywood',
                'stone' => ['ceramic', 'granite', 'granite', 'quartz', 'quartz', 'marble', 'marble', 'ceramic', 'ceramic'],
            ],
            'closet' => [
                'tone' => array_fill(0, 19, 'plywood'),
                'custom' => 'plywood',
                'finish' => 'finish_67faaa9a9c4b2',
                'tint' => ['clear', 'frosted', 'tinted'],
            ],
            'interior-door' => [
                'tone' => ['solid_core', 'solid_core', 'solid_core', 'solid_core', 'hollow_core', 'hollow_core', 'hollow_core', 'hollow_core', 'hollow_core'],
                'custom' => 'hollow_core',
                'finish' => 'stain',
                'look' => array_replace(array_fill(0, 9, 'carved_design'), [8 => '']),
            ],
            'exterior-door' => [
                'tone' => ['oak', 'material_69b484b37419f', 'material_69ae947b213de', 'mahogany', '______________', 'steel_wood', '______________', 'plywood', 'oak'],
                'custom' => 'oak',
                'look' => array_replace(array_fill(0, 9, 'carved'), [8 => 'plain']),
                'thickness' => 'two_inch',
                'thick3' => 'three_inch',
            ],
        ],
        'names' => ['woods' => [], 'stones' => [], 'doors' => []],
        'hidden' => ['woods' => [], 'stones' => [], 'doors' => []],
        // The build reads both amounts from the live interior door page.
        'sliding' => ['under_2' => '{{SLIDING_UNDER_2}}', 'from_2' => '{{SLIDING_2_TO_4}}'],
        // These two prices appeared whatever the price switches said.
        'show' => ['glass' => true, 'sliding' => true],
        // Management's own amounts for the studio's fittings: product => key => amount. Blank uses designExtras()'s link.
        'extras' => ['kitchen' => [], 'closet' => [], 'interior-door' => [], 'exterior-door' => []],
        // Names management gave the studio's fittings, in place of designExtras()'s: product => key => [Arabic, English].
        'extra_names' => ['kitchen' => [], 'closet' => [], 'interior-door' => [], 'exterior-door' => []],
        // Optional sample prices. A missing amount keeps the current tone, stone or door rate.
        'sample_prices' => [
            'closet' => [],
            'kitchen' => [],
            'worktop' => [],
            'interior_wood' => [],
            'exterior_wood' => [],
            'interior_core' => [],
        ],
    ];
}

/** Decor sources, door woods and interior cores that can take their own saved price. */
function designSamplePriceLists(): array
{
    return [
        'closet' => ['egger', 'edc26', 'medad', 'hijazi'],
        'kitchen' => ['egger', 'edc26', 'medad', 'hijazi'],
        'worktop' => ['egger', 'edc26', 'medad', 'hijazi'],
        'interior_wood' => [
            'DOOR-AFRICAN-TEAK-IROKO', 'DOOR-BURMESE-TEAK', 'DOOR-WHITE-OAK', 'DOOR-RED-MERANTI', 'DOOR-SAPELE',
            'DOOR-AFRICAN-MAHOGANY', 'DOOR-PINE', 'DOOR-BEECH', 'DOOR-AMERICAN-WALNUT', 'DOOR-ASH',
        ],
        'exterior_wood' => [
            'DOOR-AFRICAN-TEAK-IROKO', 'DOOR-BURMESE-TEAK', 'DOOR-WHITE-OAK', 'DOOR-RED-MERANTI', 'DOOR-SAPELE',
            'DOOR-AFRICAN-MAHOGANY', 'DOOR-PINE', 'DOOR-BEECH', 'DOOR-AMERICAN-WALNUT', 'DOOR-ASH',
        ],
        'interior_core' => [
            'CORE-MARINE-PLYWOOD', 'CORE-MR-MDF', 'CORE-MDF', 'CORE-NATURAL-VENEER', 'CORE-TUBULAR-CHIPBOARD', 'CORE-BLOCKBOARD',
        ],
    ];
}

/** A saved sample price, or null when the field is blank or unusable. Never throws. */
function designSamplePrice($value): ?float
{
    if ((is_int($value) || is_float($value) || is_string($value)) && is_numeric($value)) {
        $number = (float) $value;
        if (is_finite($number) && $number >= 0 && $number < 1000000) {
            return $number;
        }
    }
    return null;
}

/**
 * Every fitting the studio counts (extras18.js), in the order quotes list them.
 *
 * key => [heading, Arabic, English, unit, price switch, link, part]. The link is a saved calculator
 * price that applies while management leaves the fitting's own amount blank. "part" marks what the
 * rate per square metre, or the door's own rate, already pays for: blank then means included.
 * Without an amount, a link or that mark, a fitting is reported as unpriced and never as free.
 */
function designExtras(string $kind): array
{
    $appliance = static function (string $ar, string $en, string $key = ''): array {
        return ['الأجهزة', $ar, $en, 'each', 'appliances', $key === '' ? [] : ['appliances', $key, 'price'], false];
    };
    $item = static function (string $group, string $ar, string $en, string $unit = 'each', array $link = []): array {
        return [$group, $ar, $en, $unit, 'accessories', $link, false];
    };
    $part = static function (string $group, string $ar, string $en, string $unit = 'each'): array {
        return [$group, $ar, $en, $unit, 'accessories', [], true];
    };
    if ($kind === 'kitchen') {
        list($low, $high, $tall, $top, $front, $more) = ['التجهيز السفلي', 'التجهيز العلوي', 'الدولاب الطولي', 'سطح العمل والجدار', 'الواجهات والمقابض', 'التجهيزات الداخلية والركن'];
        $corner = ['accessories', 'corner_solution', 'price'];
        return [
            'base_drawer' => $part($low, 'درج سفلي', 'Base drawer', 'drawer'),
            'base_cabinet' => $part($low, 'خزانة سفلية بضلف', 'Base cabinet with doors'),
            'base_shelf' => $part($low, 'رفوف سفلية مفتوحة', 'Open base shelves'),
            'sink_unit' => $part($low, 'خزانة الحوض', 'Sink cabinet'),
            'cook_unit' => $part($low, 'خزانة الموقد أو الفرن', 'Hob or oven cabinet'),
            'wall_cabinet' => $part($high, 'خزانة علوية بضلف', 'Wall cabinet with doors'),
            'wall_shelf' => $part($high, 'رفوف علوية مفتوحة', 'Open wall shelves'),
            'wall_glass' => $item($high, 'خزانة علوية زجاجية', 'Glass wall cabinet'),
            'glass_frosted' => $item($high, 'زجاج مصنفر للخزانة العلوية', 'Frosted glass in a wall cabinet'),
            'glass_bronze' => $item($high, 'زجاج برونزي للخزانة العلوية', 'Bronze glass in a wall cabinet'),
            'tall_cabinet' => $item($tall, 'دولاب طولي لجهاز', 'Tall appliance cabinet'),
            'cold_hidden' => $item($tall, 'إخفاء الثلاجة أو الفريزر خلف ضلف', 'Hiding a fridge or freezer behind doors'),
            'hob_gas' => $appliance('موقد سطحي غاز', 'Gas hob', '____________________________'),
            'hob_electric' => $appliance('موقد سطحي كهربائي', 'Electric hob'),
            'hob_induction' => $appliance('موقد سطحي حثّي', 'Induction hob'),
            'oven' => $appliance('فرن مدمج', 'Built-in oven', 'oven'),
            'oven_free' => $appliance('فرن منفصل', 'Freestanding oven', 'oven'),
            'microwave' => $appliance('ميكروويف', 'Microwave', '______________'),
            'hood_1' => $appliance('شفاط مدخنة هرمية', 'Chimney hood', 'hood'),
            'hood_2' => $appliance('شفاط مدمج بشريط ظاهر', 'Built-in hood with a visible strip', 'hood'),
            'hood_3' => $appliance('شفاط مخفي داخل الخزانة', 'Hood hidden in the cabinet', 'hood'),
            'hood_4' => $appliance('شفاط منزلق', 'Slide-out hood', 'hood'),
            'hood_5' => $appliance('شفاط زجاج مائل', 'Slanted glass hood', 'hood'),
            'hood_6' => $appliance('شفاط حرف T', 'T-shape hood', 'hood'),
            'hood_7' => $appliance('شفاط كلاسيكي بكسوة خشبية', 'Classic hood with a wood canopy', 'hood'),
            'hood_8' => $appliance('شفاط مدمج في سطح الموقد', 'Downdraft hood in the hob', 'hood'),
            'fridge' => $appliance('ثلاجة', 'Fridge', 'refrigerator'),
            'freezer' => $appliance('فريزر', 'Freezer', 'freezer'),
            'fridge_freezer' => $appliance('ثلاجة وفريزر', 'Fridge and freezer', 'refrigerator'),
            'dishwasher' => $appliance('غسالة صحون', 'Dishwasher', 'dishwasher'),
            'sink_single' => $item($top, 'حوض مفرد', 'Single sink', 'each', ['accessories', '__________', 'price']),
            'sink_double' => $item($top, 'حوض مزدوج', 'Double sink'),
            'tap_chrome' => $item($top, 'خلاط كروم', 'Chrome tap'),
            'tap_black' => $item($top, 'خلاط أسود', 'Black tap'),
            'tap_brass' => $item($top, 'خلاط نحاسي', 'Brass tap'),
            'tap_gold' => $item($top, 'خلاط ذهبي', 'Gold tap'),
            'edge_round' => $item($top, 'حافة دائرية لسطح العمل', 'Bullnose worktop edge', 'metre'),
            'edge_bevel' => $item($top, 'حافة مشطوفة لسطح العمل', 'Bevelled worktop edge', 'metre'),
            'splash_low' => $item($top, 'وزرة خلفية 10 سم', '10 cm backsplash', 'metre'),
            'splash_high' => $item($top, 'كسوة خلفية 60 سم', '60 cm backsplash', 'metre'),
            'tile_wide' => $item($top, 'نمط طوب عريض للكسوة', 'Wide brick pattern', 'metre'),
            'tile_slim' => $item($top, 'نمط طوب رفيع للكسوة', 'Slim brick pattern', 'metre'),
            'front_framed' => $item($front, 'واجهات بإطار', 'Framed fronts', 'metre'),
            'front_fluted' => $item($front, 'واجهات مخدّدة', 'Fluted fronts', 'metre'),
            'cornice_plain' => $item($front, 'تاج علوي مستقيم', 'Straight cornice', 'metre'),
            'cornice_classic' => $item($front, 'تاج علوي كلاسيكي', 'Classic cornice', 'metre'),
            'handle_bar' => $part($front, 'مقبض قضيب', 'Bar handle'),
            'handle_knob' => $item($front, 'مقبض دائري', 'Knob'),
            'handle_channel' => $item($front, 'مقبض مجرى', 'Channel handle'),
            'handleless' => $item($front, 'واجهة بدون مقبض', 'Handleless front'),
            'light_under' => $item($more, 'إضاءة LED أسفل العلويات', 'LED under the wall units', 'metre'),
            'light_glass' => $item($more, 'إضاءة داخل الخزانة العلوية', 'Light inside a wall unit'),
            'soft_close' => $item($more, 'إغلاق هادئ', 'Soft closing', 'once', ['accessories', 'soft_close', 'price']),
            'bin' => $item($more, 'سلة نفايات سحّابة', 'Pull-out waste bin', 'once', ['accessories', 'waste_sorting', 'price']),
            'cutlery_tray' => $item($more, 'صينية أدوات للأدراج', 'Cutlery tray', 'once', ['accessories', '_______________________', 'price']),
            'cutlery_wood' => $item($more, 'فاصل خشبي للأدراج', 'Wood drawer divider', 'once', ['accessories', 'organizers', 'price']),
            'corner_shelves' => $item($more, 'رفوف ركن مفتوحة', 'Open corner shelves', 'each', $corner),
            'corner_carousel' => $item($more, 'صوانٍ دوّارة للركن', 'Corner carousel', 'each', $corner),
            'corner_door' => $item($more, 'خزانة ركن بباب قطري', 'Corner cabinet with a diagonal door', 'each', $corner),
        ];
    }
    if ($kind === 'closet') {
        list($in, $front, $more) = ['التقسيم الداخلي', 'الأبواب والمقابض', 'التجهيزات والركن'];
        return [
            'shelf' => $part($in, 'رف', 'Shelf'),
            'drawer' => $part($in, 'درج', 'Drawer', 'drawer'),
            'rail' => $part($in, 'علّاقة ملابس', 'Hanging rail'),
            'inside_veneer' => $item($in, 'تشطيب داخلي قشرة خشب', 'Wood veneer inside', 'bay'),
            'runner_soft' => $item($in, 'مجرى درج بإغلاق هادئ', 'Soft-close drawer runner', 'drawer'),
            'runner_full' => $item($in, 'مجرى درج سحب كامل', 'Full-extension drawer runner', 'drawer'),
            'door_wood' => $part($front, 'باب خشب', 'Wood door', 'door'),
            'mirror_door' => $item($front, 'باب مرآة', 'Mirror door', 'door', ['mirror_door_price']),
            'slide_panel' => $item($front, 'باب سحّاب مع مجراه', 'Sliding door with its rails', 'door'),
            'front_framed' => $item($front, 'واجهة بإطار', 'Framed front', 'door'),
            'front_fluted' => $item($front, 'واجهة مخددة', 'Fluted front', 'door'),
            'front_gold' => $item($front, 'واجهة بخطوط ذهبية', 'Front with gold bands', 'door'),
            'handle_bar' => $part($front, 'مقبض قضيب', 'Bar handle'),
            'handle_knob' => $item($front, 'مقبض دائري', 'Knob'),
            'handle_long' => $item($front, 'مقبض طولي', 'Long pull'),
            'handleless' => $item($front, 'باب بدون مقبض', 'Handleless door', 'door'),
            'light_inside' => $item($more, 'إضاءة LED داخلية', 'LED inside', 'bay'),
            'light_sensor' => $item($more, 'إضاءة LED بحساس', 'LED with a sensor', 'bay'),
            'light_sides' => $item($more, 'إضاءة جانبية إضافية', 'Extra side lighting', 'bay'),
            'mirror_inside' => $item($more, 'مرآة داخلية', 'Inside mirror'),
            'shoe_shelf' => $item($more, 'رف أحذية سفلي', 'Lower shoe shelf'),
            'shoe_pullout' => $item($more, 'سحّاب أحذية', 'Pull-out shoe rack'),
            'trouser_rack' => $item($more, 'علّاقة بناطيل سحّابة', 'Pull-out trouser rack'),
            'tie_rack' => $item($more, 'علّاقة ربطات', 'Tie rack'),
            'safe' => $item($more, 'خزنة صغيرة', 'Small safe'),
            'corner_shelves' => $item($more, 'رفوف ركن مفتوحة', 'Open corner shelves'),
            'corner_rail' => $item($more, 'تعليق قطري للركن', 'Diagonal corner rail'),
            'corner_door' => $item($more, 'خزانة ركن بباب قطري', 'Corner cabinet with a diagonal door'),
        ];
    }
    list($frame, $glass, $metal) = ['الضلفة والحلق', 'الزجاج', 'الإكسسوارات'];
    if ($kind === 'interior-door') {
        return [
            'leaf_thick' => $item($frame, 'ضلفة بسماكة 4.5 سم', '4.5 cm leaf', 'leaf'),
            'frame_1' => $item($frame, 'حلق بعرض 8 سم', '8 cm frame', 'once'),
            'frame_2' => $item($frame, 'حلق بعرض 10 سم', '10 cm frame', 'once'),
            'arch_both' => $item($frame, 'برواز على الجهتين', 'Architrave on both sides', 'once'),
            'glass_strip' => $item($glass, 'فتحة زجاج طولية', 'Vertical glass', 'leaf'),
            'glass_upper' => $item($glass, 'زجاج علوي كامل', 'Upper glass', 'leaf'),
            'glass_frosted' => $item($glass, 'زجاج مصنفر', 'Frosted glass', 'leaf'),
            'glass_bronze' => $item($glass, 'زجاج برونزي', 'Bronze glass', 'leaf'),
            'lock' => $part($metal, 'قفل عادي', 'Standard lock'),
            'lock_magnetic' => $item($metal, 'قفل مغناطيسي', 'Magnetic lock'),
            'lock_hidden' => $item($metal, 'قفل غير ظاهر', 'Hidden lock'),
            'hinge' => $part($metal, 'مفصلات عادية', 'Standard hinges', 'leaf'),
            'hinge_hidden' => $item($metal, 'مفصلات مخفية', 'Concealed hinges', 'leaf'),
            'hinge_soft' => $item($metal, 'مفصلات بإغلاق هادئ', 'Soft-close hinges', 'leaf'),
            'handle_lever' => $part($metal, 'مقبض رافعة', 'Lever handle'),
            'handle_knob' => $item($metal, 'مقبض دائري', 'Knob'),
            'handle_pull' => $item($metal, 'مقبض سحب', 'Pull handle'),
            'closer_top' => $item($metal, 'غالق علوي', 'Overhead closer'),
            'closer_hidden' => $item($metal, 'غالق مخفي', 'Concealed closer'),
            'seal_side' => $item($metal, 'كاوتشوك جانبي', 'Side seal', 'once'),
            'seal_full' => $item($metal, 'كاوتشوك سفلي وجانبي', 'Bottom and side seal', 'once'),
        ];
    }
    return [
        'frame_1' => $item($frame, 'حلق بعرض 10 سم', '10 cm frame', 'once'),
        'frame_2' => $item($frame, 'حلق بعرض 12 سم', '12 cm frame', 'once'),
        'side_light' => $item($glass, 'لوح جانبي زجاجي', 'Glass side light'),
        'fan_flat' => $item($glass, 'جزء علوي مستقيم', 'Rectangular fanlight'),
        'fan_arch' => $item($glass, 'جزء علوي مقوس', 'Arched fanlight'),
        'glass_frosted' => $item($glass, 'زجاج مصنفر', 'Frosted glass', 'pane'),
        'glass_pattern' => $item($glass, 'زجاج مزخرف', 'Decorative glass', 'pane'),
        'lock' => $part($metal, 'قفل عادي', 'Standard lock'),
        'lock_multi' => $item($metal, 'قفل متعدد النقاط', 'Multipoint lock'),
        'lock_smart' => $item($metal, 'قفل ذكي', 'Smart lock'),
        'hinge' => $part($metal, 'مفصلات ظاهرة', 'Visible hinges', 'leaf'),
        'hinge_hidden' => $item($metal, 'مفصلات مخفية', 'Concealed hinges', 'leaf'),
        'hinge_pivot' => $item($metal, 'مفصلات محورية', 'Pivot hinges', 'leaf'),
        'handle_pull' => $part($metal, 'مقبض سحب', 'Pull handle'),
        'handle_lever' => $item($metal, 'مقبض رافعة', 'Lever handle'),
        'handle_long' => $item($metal, 'مقبض طويل', 'Long pull'),
        'threshold_wood' => $part($frame, 'عتبة خشب', 'Wood threshold'),
        'threshold_metal' => $item($frame, 'عتبة ألمنيوم', 'Aluminium threshold'),
        'viewer' => $item($metal, 'عين سحرية', 'Door viewer'),
        'viewer_digital' => $item($metal, 'عين سحرية رقمية', 'Digital viewer'),
        'mail' => $item($metal, 'فتحة بريد بغطاء', 'Letter plate with a flap'),
        'seal_double' => $item($metal, 'عزل مزدوج', 'Double weather seal', 'once'),
    ];
}

/** The linked saved price, or null. A link saved as zero says nothing about the fitting, so it is not a price. */
function designExtraLinked(array $saved, string $kind, array $link): ?float
{
    if (!$link) {
        return null;
    }
    $value = $saved[DESIGN_KINDS[$kind]['section']] ?? null;
    foreach ($link as $step) {
        $value = is_array($value) ? $value[$step] ?? null : null;
    }
    return is_numeric($value) && is_finite((float) $value) && (float) $value > 0 ? (float) $value : null;
}

/**
 * Prices the counted fittings. $saved is designSavedPricing(): the built-in defaults are never a price here.
 * Quantities come from a browser, so unknown keys and impossible numbers are dropped.
 *
 * @return list<array{key: string, ar: string, en: string, show: string, link: array, state: string, amount: float}>
 *   state: priced, included, or open when no amount is saved
 */
function designExtraLines(string $kind, $counts, array $options, array $saved): array
{
    $lines = [];
    foreach (is_array($counts) ? designExtras($kind) : [] as $key => list(, , , $unit, $show, $link, $part)) {
        list($ar, $en) = designExtraName($options, $kind, $key);
        $count = $counts[$key] ?? null;
        if (!is_int($count) && !is_float($count) || !is_finite((float) $count) || $count <= 0) {
            continue;
        }
        $count = $unit === 'once' ? 1.0 : ($unit === 'metre' ? round(min((float) $count, 100), 2) : floor(min((float) $count, 500)));
        if ($count <= 0) {
            continue;
        }
        $rate = $options['extras'][$kind][$key] ?? designExtraLinked($saved, $kind, $link);
        $many = $unit === 'metre' ? [" ($count م)", " ($count m)"] : ($count > 1 ? [" ($count)", " ($count)"] : ['', '']);
        $lines[] = ['key' => $key, 'ar' => $ar . $many[0], 'en' => $en . $many[1], 'show' => $show, 'link' => $link,
            'state' => $rate === null ? ($part ? 'included' : 'open') : ((float) $rate > 0 ? 'priced' : 'included'), 'amount' => (float) $rate * $count];
    }
    return $lines;
}

/** @return array{0: string, 1: string} the names of the lines in one state, for a single row */
function designExtraNames(array $lines): array
{
    return [implode('، ', array_column($lines, 'ar')), implode(', ', array_column($lines, 'en'))];
}

/** Saved groups a studio finish can point to: map field => [pricing group, may be empty]. */
function designMapGroups(string $kind): array
{
    return [
        'kitchen' => ['tone' => 'materials', 'custom' => 'materials', 'stone' => 'countertops'],
        'closet' => ['tone' => 'materials', 'custom' => 'materials', 'finish' => 'finishes', 'tint' => 'glass_types'],
        'interior-door' => ['tone' => 'materials', 'custom' => 'materials', 'finish' => 'finishes', 'look' => 'features'],
        'exterior-door' => ['tone' => 'materials', 'custom' => 'materials', 'look' => 'designs', 'thickness' => 'thicknesses', 'thick3' => 'thicknesses'],
    ][$kind];
}

/** Drops anything unknown or out of bounds, so a damaged row cannot break either page. */
function designClean($saved): array
{
    $base = designDefaults();
    if (!is_array($saved)) {
        return $base;
    }
    // Version 1 kept two sets. The calculator's is now the one both use.
    foreach (['limits', 'defaults'] as $part) {
        foreach ((array) ($saved[$part] ?? []) as $kind => $set) {
            if (is_array($set) && (isset($set['studio']) || array_key_exists('calculator', $set))) {
                $saved[$part][$kind] = $set['calculator'] ?? null;
            }
        }
    }
    // Before version 3 the studio could draw ten doors at most, and saving any setting stored that limit.
    if ((int) ($saved['version'] ?? 1) < 3 && ($saved['limits']['closet']['doors'] ?? null) == [1, 10]) {
        unset($saved['limits']['closet']['doors']);
    }
    foreach ($base['limits'] as $kind => $fields) {
        $from = $saved['limits'][$kind] ?? null;
        if (!is_array($from)) {
            continue;
        }
        $clean = [];
        foreach ($fields ?? ['width' => null, 'height' => null] as $field => $range) {
            $min = $from[$field][0] ?? null;
            $max = $from[$field][1] ?? null;
            $bound = $field === 'doors' ? [1, 40] : [10, 2000];
            $ok = is_numeric($min) && is_numeric($max) && $min >= $bound[0] && $max <= $bound[1] && $min <= $max
                && ($field !== 'doors' || (float) $min === floor((float) $min) && (float) $max === floor((float) $max));
            if ($ok) {
                $clean[$field] = [$min + 0, $max + 0];
            } elseif ($range !== null) {
                $clean[$field] = $range;
            }
        }
        if ($fields !== null || count($clean) === 2) {
            $base['limits'][$kind] = $clean;
        }
    }
    $site = trim((string) (is_scalar($saved['mark']['site'] ?? null) ? $saved['mark']['site'] : ''));
    if (preg_match('~^[a-z0-9][a-z0-9.\-/]{3,59}$~iD', $site)) {
        $base['mark']['site'] = $site;
    }
    $phones = array_values(array_filter((array) ($saved['mark']['phones'] ?? []), static function ($phone): bool {
        return is_string($phone) && preg_match('/^\+?[0-9][0-9 ]{5,18}$/D', $phone) === 1;
    }));
    if ($phones) {
        $base['mark']['phones'] = array_slice($phones, 0, 2);
    }
    foreach ($base['defaults'] as $kind => $fields) {
        $from = $saved['defaults'][$kind] ?? [];
        if (in_array($from['shape'] ?? null, DESIGN_SHAPES, true)) {
            $base['defaults'][$kind]['shape'] = $from['shape'];
        }
        if (in_array($from['depth'] ?? null, DESIGN_DEPTHS, true)) {
            $base['defaults'][$kind]['depth'] = $from['depth'];
        }
    }
    foreach ($base['map'] as $kind => $fields) {
        foreach ($fields as $field => $value) {
            $from = $saved['map'][$kind][$field] ?? null;
            if (is_string($value)) {
                if (is_string($from) && $from !== '') {
                    $base['map'][$kind][$field] = $from;
                }
            } elseif (is_array($from)) {
                foreach ($value as $i => $key) {
                    if (is_string($from[$i] ?? null) && ($from[$i] !== '' || $field === 'look' && $kind === 'interior-door')) {
                        $base['map'][$kind][$field][$i] = $from[$i];
                    }
                }
            }
        }
    }
    foreach (['woods', 'stones', 'doors'] as $list) {
        $count = count(designCatalogue()[$list]);
        foreach ((array) ($saved['names'][$list] ?? []) as $i => $pair) {
            $ar = is_string($pair[0] ?? null) ? trim($pair[0]) : '';
            $en = is_string($pair[1] ?? null) ? trim($pair[1]) : '';
            if (is_int($i) && $i >= 0 && $i < $count && $ar !== '' && $en !== '') {
                $base['names'][$list][$i] = [mb_substr($ar, 0, 60), mb_substr($en, 0, 60)];
            }
        }
        foreach ((array) ($saved['hidden'][$list] ?? []) as $i) {
            if (is_int($i) && $i >= 0 && $i < $count) {
                $base['hidden'][$list][] = $i;
            }
        }
        $base['hidden'][$list] = array_values(array_unique($base['hidden'][$list]));
    }
    foreach (['under_2', 'from_2'] as $band) {
        $amount = $saved['sliding'][$band] ?? null;
        if (is_numeric($amount) && $amount >= 0 && $amount < 100000) {
            $base['sliding'][$band] = $amount + 0;
        }
    }
    foreach (['glass', 'sliding'] as $price) {
        if (is_bool($saved['show'][$price] ?? null)) {
            $base['show'][$price] = $saved['show'][$price];
        }
    }
    foreach ($base['extras'] as $kind => $none) {
        foreach (designExtras($kind) as $key => $row) {
            $amount = $saved['extras'][$kind][$key] ?? null;
            if (is_numeric($amount) && $amount >= 0 && $amount < 1000000) {
                $base['extras'][$kind][$key] = $amount + 0;
            }
            $pair = $saved['extra_names'][$kind][$key] ?? null;
            $ar = is_array($pair) && is_string($pair[0] ?? null) ? trim($pair[0]) : '';
            $en = is_array($pair) && is_string($pair[1] ?? null) ? trim($pair[1]) : '';
            // A name left as it was, or half written, keeps the built-in one.
            if ($ar !== '' && $en !== '' && [$ar, $en] !== [$row[1], $row[2]]) {
                $base['extra_names'][$kind][$key] = [mb_substr($ar, 0, 80), mb_substr($en, 0, 80)];
            }
        }
    }
    foreach (designSamplePriceLists() as $group => $keys) {
        foreach ($keys as $key) {
            $amount = designSamplePrice($saved['sample_prices'][$group][$key] ?? null);
            if ($amount !== null) {
                $base['sample_prices'][$group][$key] = $amount + 0;
            }
        }
    }
    return $base;
}

/** The Arabic and English names of one fitting, as management named it or as built in. */
function designExtraName(array $options, string $kind, string $key): array
{
    $row = designExtras($kind)[$key];
    return $options['extra_names'][$kind][$key] ?? [$row[1], $row[2]];
}

/**
 * Counts one opening of the studio or a calculator by a signed-in customer, for the
 * users list in the settings. Opening the same page again within half an hour is the
 * same visit. It never stops the page: a failure is only logged.
 */
function designNoteUse(PDO $pdo, int $customer, string $place): void
{
    static $ready = false;
    $places = ['studio', 'kitchen', 'closet', 'interior-door', 'exterior-door'];
    if ($customer <= 0 || !in_array($place, $places, true)) {
        return;
    }
    try {
        $now = time();
        if (session_status() === PHP_SESSION_ACTIVE) {
            if ($now - (int) ($_SESSION['design_use'][$place] ?? 0) < 1800) {
                return;
            }
            $_SESSION['design_use'][$place] = $now;
        }
        if (!$ready) {
            $pdo->exec('CREATE TABLE IF NOT EXISTS woodwork_customer_uses (
                customer_id INT NOT NULL, place VARCHAR(20) NOT NULL, uses INT NOT NULL DEFAULT 0,
                first_used_at DATETIME NOT NULL, last_used_at DATETIME NOT NULL,
                PRIMARY KEY (customer_id, place), KEY idx_last_used (last_used_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
            $ready = true;
        }
        $pdo->prepare('INSERT INTO woodwork_customer_uses (customer_id, place, uses, first_used_at, last_used_at) VALUES (?, ?, 1, NOW(), NOW())
            ON DUPLICATE KEY UPDATE uses = uses + 1, last_used_at = NOW()')->execute([$customer, $place]);
    } catch (Throwable $error) {
        error_log('design use: ' . get_class($error));
    }
}

function designOptions(PDO $pdo): array
{
    try {
        $row = $pdo->prepare('SELECT setting_value FROM woodwork_settings WHERE setting_key = ?');
        $row->execute([DESIGN_OPTIONS_KEY]);
        return designClean(json_decode((string) $row->fetchColumn(), true));
    } catch (Throwable $error) {
        error_log('design_options: ' . get_class($error));
        return designDefaults();
    }
}

/** The shared limits in centimetres. $doors is getDoorDimensionLimits(), in metres. */
function designLimits(array $options, string $kind, array $doors): array
{
    $saved = $options['limits'][$kind];
    if ($saved !== null) {
        return $saved;
    }
    $door = $doors[$kind === 'interior-door' ? 'interior' : 'exterior'];
    $cm = static function ($metres): float {
        return round((float) $metres * 100, 3);
    };
    return [
        'width' => [$cm($door['width_min']), $cm($door['width_max'])],
        'height' => [$cm($door['height_min']), $cm($door['height_max'])],
    ];
}

/** The part of the shared limits the studio can draw, in whole centimetres as its fields need. */
function designStudioLimits(array $limits, string $kind): array
{
    $studio = [];
    foreach (designDrawn($kind) as $field => $drawn) {
        $min = max($drawn[0], (int) ceil($limits[$field][0]));
        $max = min($drawn[1], (int) floor($limits[$field][1]));
        // Limits entirely outside the drawing range cannot apply to a drawing.
        $studio[$field] = $min <= $max ? [$min, $max] : $drawn;
    }
    return $studio;
}

function designFinishName(array $options, string $list, int $i): array
{
    $row = designCatalogue()[$list][$i];
    return $options['names'][$list][$i] ?? [$row[0], $row[1]];
}

/** The saved rate a studio finish uses. Custom tones come after the catalogue. */
function designMapped(array $options, string $kind, string $field, int $i): string
{
    $map = $options['map'][$kind];
    return $map[$field][$i] ?? $map['custom'];
}

/**
 * Finishes the studio leaves out, per product: those hidden by an admin and
 * those whose saved option is hidden. A finish whose option was never saved stays.
 */
function designHiddenFinishes(array $options, array $pricing): array
{
    $hidden = [];
    foreach (['kitchen' => ['tone' => 'woods', 'stone' => 'stones'], 'closet' => ['tone' => 'woods'],
        'interior-door' => ['tone' => 'doors'], 'exterior-door' => ['tone' => 'doors']] as $kind => $fields) {
        $section = DESIGN_KINDS[$kind]['section'];
        foreach ($fields as $field => $list) {
            $group = designMapGroups($kind)[$field];
            $out = $options['hidden'][$list];
            foreach ($options['map'][$kind][$field] as $i => $key) {
                if (!empty($pricing[$section][$group][$key]['hidden'])) {
                    $out[] = $i;
                }
            }
            $out = array_values(array_unique($out));
            sort($out);
            $hidden[$kind][$field] = $out;
        }
    }
    return $hidden;
}

/** What the studio page receives. Never add a rate here: customers can read it. */
function designStudioSettings(PDO $pdo): array
{
    defined('ADMIN_SETTINGS') || define('ADMIN_SETTINGS', false);
    require_once __DIR__ . '/../admin/functions/pricing_functions.php';
    $options = designOptions($pdo);
    // Only a signed-in customer reaches this point on the customer's studio; management's studio has no customer.
    if (!defined('SINDIAN_STUDIO_ADMIN') && isset($GLOBALS['wwCustomer']['id'])) {
        designNoteUse($pdo, (int) $GLOBALS['wwCustomer']['id'], 'studio');
    }
    $doors = getDoorDimensionLimits($pdo);
    $limits = [];
    $defaults = [];
    foreach (DESIGN_KINDS as $kind => $info) {
        $limits[$kind] = designStudioLimits(designLimits($options, $kind, $doors), $kind);
        $defaults[$kind] = $options['defaults'][$kind] ?? new stdClass();
    }
    return [
        'limits' => $limits,
        'defaults' => $defaults,
        'names' => array_map(static function (array $names) {
            return (object) $names;
        }, $options['names']),
        'hidden' => designHiddenFinishes($options, designSavedPricing($pdo)),
        'mark' => $options['mark'],
    ];
}

/** The same watermark on the PDF files the server makes. */
function designMarkPdf(\Mpdf\Mpdf $pdf, array $mark): void
{
    $logo = dirname(__DIR__, 2) . '/assets/img/logo.png';
    $pdf->SetWatermarkText($mark['site'] . '  ' . implode('  ', $mark['phones']), 0.07);
    $pdf->watermark_font = 'dejavusanscondensed';
    $pdf->showWatermarkText = true;
    if (is_file($logo)) {
        $pdf->SetWatermarkImage($logo, 0.1, 'F');
        $pdf->showWatermarkImage = true;
    }
}

/**
 * Drawings saved since the watermark carry their own, ruled off by one dark line near the foot.
 * mPDF marks a page when it ends, so call this after adding the page.
 */
function designMarkPage(\Mpdf\Mpdf $pdf, string $jpeg = ''): void
{
    $own = false;
    $bitmap = $jpeg !== '' ? @imagecreatefromstring($jpeg) : false;
    if ($bitmap && imagesx($bitmap) === 960 && imagesy($bitmap) === 651) {
        $own = true;
        foreach ([60, 200, 480, 760, 900] as $x) {
            $own = $own && (imagecolorat($bitmap, $x, 611) >> 8 & 255) < 130;
        }
    }
    $pdf->showWatermarkText = !$own;
    $pdf->showWatermarkImage = !$own && $pdf->watermarkImage;
}

/**
 * The saved settings exactly as stored. getPricingSettings() fills gaps with
 * built-in defaults and may write them, so it must not be used for editing.
 */
function designSavedPricing(PDO $pdo): array
{
    $rows = $pdo->query("SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key IN ('pricing_all', 'woodwork_pricing')");
    $saved = $rows ? $rows->fetchAll(PDO::FETCH_KEY_PAIR) : [];
    $pricing = json_decode((string) ($saved['pricing_all'] ?? ''), true)
        ?: json_decode((string) ($saved['woodwork_pricing'] ?? ''), true);
    return is_array($pricing) ? $pricing : [];
}
