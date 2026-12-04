// medical-catalog.js - الموسوعة الطبية الشاملة (الأدوية بالمادة الفعالة + التحاليل + الأشعة + ربط الأسر)
(function() {
  window.MEDICAL_DRUGS_CATALOG = [
    // 1. مسكنات وخافض حرارة ومضادات التهاب وتورم
    { trade: 'Panadol Advance 500mg Tab', ar: 'بانادول أدفانس 500 مجم أقراص', active: 'Paracetamol', form: 'أقراص' },
    { trade: 'Panadol Extra Tab', ar: 'بانادول إكسترا أقراص', active: 'Paracetamol + Caffeine', form: 'أقراص' },
    { trade: 'Abimol 500mg Tab', ar: 'أبيمول 500 مجم أقراص', active: 'Paracetamol', form: 'أقراص' },
    { trade: 'Adol 500mg Caplet', ar: 'أدول 500 مجم أقراص', active: 'Paracetamol', form: 'أقراص' },
    { trade: 'Cetal 500mg Tab', ar: 'سيتال 500 مجم أقراص', active: 'Paracetamol', form: 'أقراص' },
    { trade: 'Cetal Syrup 120ml', ar: 'سيتال شراب للأطفال', active: 'Paracetamol', form: 'شراب' },
    { trade: 'Abimol Syrup', ar: 'أبيمول شراب للأطفال', active: 'Paracetamol', form: 'شراب' },
    { trade: 'Paramol Syrup', ar: 'بارامول شراب للأطفال', active: 'Paracetamol', form: 'شراب' },
    { trade: 'Cetal Drops', ar: 'سيتال نقط للرضع', active: 'Paracetamol', form: 'نقط' },
    { trade: 'Cetal Supp 120mg', ar: 'سيتال لبوس للأطفال', active: 'Paracetamol', form: 'لبوس' },
    { trade: 'Brufen 400mg Tab', ar: 'بروفين 400 مجم أقراص', active: 'Ibuprofen', form: 'أقراص' },
    { trade: 'Brufen 600mg Tab', ar: 'بروفين 600 مجم أقراص', active: 'Ibuprofen', form: 'أقراص' },
    { trade: 'Brufen Syrup', ar: 'بروفين شراب للأطفال', active: 'Ibuprofen', form: 'شراب' },
    { trade: 'Megafen Syrup', ar: 'ميجافين شراب للأطفال', active: 'Ibuprofen + Paracetamol', form: 'شراب' },
    { trade: 'Cataflam 50mg Tab', ar: 'كتافلام 50 مجم أقراص', active: 'Diclofenac Potassium', form: 'أقراص' },
    { trade: 'Catafast 50mg Sachets', ar: 'كتافاست فوار أكياس', active: 'Diclofenac Potassium', form: 'فوار' },
    { trade: 'Voltaren 75mg Amp', ar: 'فولتارين 75 مجم أمبول', active: 'Diclofenac Sodium', form: 'حقن' },
    { trade: 'Declophen 75mg Amp', ar: 'ديكلوفين 75 مجم أمبول', active: 'Diclofenac Sodium', form: 'حقن' },
    { trade: 'Dolphin 12.5mg Supp', ar: 'دولفين 12.5 لبوس للأطفال', active: 'Diclofenac Sodium', form: 'لبوس' },
    { trade: 'Dolphin 25mg Supp', ar: 'دولفين 25 لبوس للأطفال', active: 'Diclofenac Sodium', form: 'لبوس' },
    { trade: 'Ketolac 10mg Tab', ar: 'كيتولاك 10 مجم أقراص', active: 'Ketorolac', form: 'أقراص' },
    { trade: 'Ketolac 30mg Amp', ar: 'كيتولاك 30 مجم أمبول', active: 'Ketorolac', form: 'حقن' },
    { trade: 'Celebrex 200mg Cap', ar: 'سيليبريكس 200 مجم كبسول', active: 'Celecoxib', form: 'كبسول' },
    { trade: 'Arcoxia 90mg Tab', ar: 'أركوكسيا 90 مجم أقراص', active: 'Etoricoxib', form: 'أقراص' },
    { trade: 'Alphintern Tab', ar: 'ألفينترن أقراص للتورم', active: 'Chymotrypsin + Trypsin', form: 'أقراص' },
    { trade: 'Ambezim-G Tab', ar: 'أمبيزيم-جي أقراص', active: 'Chymotrypsin + Trypsin', form: 'أقراص' },
    { trade: 'Maxilase Syrup', ar: 'ماكسيلاز شراب مضاد للتورم', active: 'Alpha-Amylase', form: 'شراب' },

    // 2. المضادات الحيوية والمطهرات المعوية
    { trade: 'Augmentin 1g Tab', ar: 'أوجمنتين 1 جم أقراص', active: 'Amoxicillin + Clavulanic Acid', form: 'أقراص' },
    { trade: 'Hibiotic 1g Tab', ar: 'هايبيوتك 1 جم أقراص', active: 'Amoxicillin + Clavulanic Acid', form: 'أقراص' },
    { trade: 'Curam 1g Tab', ar: 'كيورام 1 جم أقراص', active: 'Amoxicillin + Clavulanic Acid', form: 'أقراص' },
    { trade: 'Megamox 1g Tab', ar: 'ميجاموكس 1 جم أقراص', active: 'Amoxicillin + Clavulanic Acid', form: 'أقراص' },
    { trade: 'Augmentin 457mg Susp', ar: 'أوجمنتين 457 شراب للأطفال', active: 'Amoxicillin + Clavulanic Acid', form: 'شراب' },
    { trade: 'Hibiotic 457mg Susp', ar: 'هايبيوتك 457 شراب للأطفال', active: 'Amoxicillin + Clavulanic Acid', form: 'شراب' },
    { trade: 'Curam 457mg Susp', ar: 'كيورام 457 شراب للأطفال', active: 'Amoxicillin + Clavulanic Acid', form: 'شراب' },
    { trade: 'Flumox 500mg Cap', ar: 'فلوموكس 500 مجم كبسول', active: 'Amoxicillin + Flucloxacillin', form: 'كبسول' },
    { trade: 'Flumox 1g Tab', ar: 'فلوموكس 1 جم أقراص', active: 'Amoxicillin + Flucloxacillin', form: 'أقراص' },
    { trade: 'Zithromax 500mg Cap', ar: 'زيثروماكس 500 مجم كبسول', active: 'Azithromycin', form: 'كبسول' },
    { trade: 'Zisrocin 500mg Cap', ar: 'زيسروسين 500 مجم كبسول', active: 'Azithromycin', form: 'كبسول' },
    { trade: 'Xithrone 500mg Tab', ar: 'زيثرون 500 مجم أقراص', active: 'Azithromycin', form: 'أقراص' },
    { trade: 'Zithromax 200mg Susp', ar: 'زيثروماكس شراب للأطفال', active: 'Azithromycin', form: 'شراب' },
    { trade: 'Zinnat 500mg Tab', ar: 'زينات 500 مجم أقراص', active: 'Cefuroxime', form: 'أقراص' },
    { trade: 'Zinnat 250mg Susp', ar: 'زينات شراب للأطفال', active: 'Cefuroxime', form: 'شراب' },
    { trade: 'Suprax 400mg Cap', ar: 'سوبراكس 400 مجم كبسول', active: 'Cefixime', form: 'كبسول' },
    { trade: 'Suprax 100mg Susp', ar: 'سوبراكس شراب للأطفال', active: 'Cefixime', form: 'شراب' },
    { trade: 'Ciprofar 500mg Tab', ar: 'سيبروفار 500 مجم أقراص', active: 'Ciprofloxacin', form: 'أقراص' },
    { trade: 'Ciprocin 500mg Tab', ar: 'سيبروسين 500 مجم أقراص', active: 'Ciprofloxacin', form: 'أقراص' },
    { trade: 'Tavanic 500mg Tab', ar: 'تافانيك 500 مجم أقراص', active: 'Levofloxacin', form: 'أقراص' },
    { trade: 'Levoxin 500mg Tab', ar: 'ليفوكسين 500 مجم أقراص', active: 'Levofloxacin', form: 'أقراص' },
    { trade: 'Ceftriaxone 1g Vial', ar: 'سفترياكسون 1 جم حقن', active: 'Ceftriaxone', form: 'حقن' },
    { trade: 'Xone 1g Vial', ar: 'زوكسون 1 جم حقن', active: 'Ceftriaxone', form: 'حقن' },
    { trade: 'Cefotax 1g Vial', ar: 'سيفوتاكس 1 جم حقن', active: 'Cefotaxime', form: 'حقن' },
    { trade: 'Unasyn 1.5g Vial', ar: 'يوناسين 1.5 جم حقن', active: 'Ampicillin + Sulbactam', form: 'حقن' },
    { trade: 'Dalacin C 300mg Cap', ar: 'دالاسين سي 300 مجم كبسول', active: 'Clindamycin', form: 'كبسول' },
    { trade: 'Vibramycin 100mg Cap', ar: 'فيبراميسين 100 مجم كبسول', active: 'Doxycycline', form: 'كبسول' },
    { trade: 'Flagyl 500mg Tab', ar: 'فلاجيل 500 مجم أقراص', active: 'Metronidazole', form: 'أقراص' },
    { trade: 'Amrizole 500mg Tab', ar: 'أمريزول 500 مجم أقراص', active: 'Metronidazole', form: 'أقراص' },
    { trade: 'Flagyl Susp', ar: 'فلاجيل شراب للأطفال', active: 'Metronidazole', form: 'شراب' },
    { trade: 'Antinal Cap', ar: 'أنتينال كبسول مطهر معوي', active: 'Nifuroxazide', form: 'كبسول' },
    { trade: 'Antinal Susp', ar: 'أنتينال شراب للأطفال', active: 'Nifuroxazide', form: 'شراب' },
    { trade: 'Nanazoxid 500mg Tab', ar: 'نانازوكسيد 500 مجم أقراص', active: 'Nitazoxanide', form: 'أقراص' },
    { trade: 'Nanazoxid Susp', ar: 'نانازوكسيد شراب للأطفال', active: 'Nitazoxanide', form: 'شراب' },
    { trade: 'Diflucan 150mg Cap', ar: 'ديفلوكان 150 مجم مضاد فطريات', active: 'Fluconazole', form: 'كبسول' },
    // 3. الجهاز الهضمي والمعدة والقولون والكبد
    { trade: 'Controloc 40mg Tab', ar: 'كونترولوك 40 مجم أقراص للمعدة', active: 'Pantoprazole', form: 'أقراص' },
    { trade: 'Pantoloc 40mg Tab', ar: 'بانتولوك 40 مجم أقراص للمعدة', active: 'Pantoprazole', form: 'أقراص' },
    { trade: 'Zurcal 40mg Tab', ar: 'زوركال 40 مجم أقراص للمعدة', active: 'Pantoprazole', form: 'أقراص' },
    { trade: 'Nexium 40mg Tab', ar: 'نيكسيوم 40 مجم أقراص للمعدة', active: 'Esomeprazole', form: 'أقراص' },
    { trade: 'Esomelodan 40mg Cap', ar: 'إيزوميلودان 40 مجم كبسول', active: 'Esomeprazole', form: 'كبسول' },
    { trade: 'Omez 20mg Cap', ar: 'أوميز 20 مجم كبسول للحموضة', active: 'Omeprazole', form: 'كبسول' },
    { trade: 'Gasec 20mg Cap', ar: 'جاسيك 20 مجم كبسول', active: 'Omeprazole', form: 'كبسول' },
    { trade: 'Antodine 40mg Tab', ar: 'أنتودين 40 مجم أقراص للحموضة', active: 'Famotidine', form: 'أقراص' },
    { trade: 'Gaviscon Advance Susp', ar: 'جافيسكون أدفانس شراب', active: 'Sodium Alginate', form: 'شراب' },
    { trade: 'Mucogel Susp', ar: 'ميوكوجيل شراب للحموضة', active: 'Aluminium + Magnesium Hydroxide', form: 'شراب' },
    { trade: 'Visceralgine Tab', ar: 'فيسيرالجين أقراص للمغص', active: 'Tiemonium Methylsulphate', form: 'أقراص' },
    { trade: 'Spasmofree Tab', ar: 'سبازموفري أقراص للمغص', active: 'Tiemonium Methylsulphate', form: 'أقراص' },
    { trade: 'Visceralgine Syrup', ar: 'فيسيرالجين شراب للمغص للأطفال', active: 'Tiemonium Methylsulphate', form: 'شراب' },
    { trade: 'Buscopan Tab', ar: 'بسكوبان أقراص للتقلصات', active: 'Hyoscine Butylbromide', form: 'أقراص' },
    { trade: 'Colona Tab', ar: 'كولونا أقراص للقولون العصبي', active: 'Mebeverine + Sulpiride', form: 'أقراص' },
    { trade: 'Coloverin-D Tab', ar: 'كولوفيرين-د أقراص للقولون', active: 'Mebeverine + Dimethicone', form: 'أقراص' },
    { trade: 'Duspatalin 200mg Cap', ar: 'دوسباتالين 200 مجم للقولون', active: 'Mebeverine', form: 'كبسول' },
    { trade: 'Motilium 10mg Tab', ar: 'موتيليوم 10 مجم أقراص للقيء', active: 'Domperidone', form: 'أقراص' },
    { trade: 'Motinorm Syrup', ar: 'موتينورم شراب للقيء للأطفال', active: 'Domperidone', form: 'شراب' },
    { trade: 'Danset 8mg Amp', ar: 'دانسيت 8 مجم حقن للقيء', active: 'Ondansetron', form: 'حقن' },
    { trade: 'Zofran 4mg Amp', ar: 'زوفران 4 مجم حقن للقيء', active: 'Ondansetron', form: 'حقن' },
    { trade: 'Smecta Sachets', ar: 'سميكتا أكياس للإسهال', active: 'Diosmectite', form: 'فوار' },
    { trade: 'Kapect Susp', ar: 'كابكت شراب للإسهال', active: 'Kaolin + Pectin', form: 'شراب' },
    { trade: 'Duphalac Syrup', ar: 'دوفالاك شراب للإمساك', active: 'Lactulose', form: 'شراب' },
    { trade: 'Minilax Tab', ar: 'مينيلاكس أقراص ملينة', active: 'Bisacodyl', form: 'أقراص' },
    { trade: 'Hepamarin Cap', ar: 'هيبامارين كبسول لدعم الكبد', active: 'Silymarin', form: 'كبسول' },
    { trade: 'Legalon 140mg Cap', ar: 'ليجالون 140 مجم للكبد', active: 'Silymarin', form: 'كبسول' },

    // 4. الجهاز التنفسي والحساسية والكحة والجيوب الأنفية
    { trade: 'Congestal Tab', ar: 'كونجستال أقراص للبرد', active: 'Paracetamol + Chlorpheniramine + Pseudoephedrine', form: 'أقراص' },
    { trade: 'Comtrex Tab', ar: 'كومتركس أقراص للبرد', active: 'Paracetamol + Brompheniramine + Pseudoephedrine', form: 'أقراص' },
    { trade: '123 Tab', ar: 'وان تو ثري أقراص للبرد', active: 'Paracetamol + Chlorpheniramine + Pseudoephedrine', form: 'أقراص' },
    { trade: 'Panadol Cold & Flu Tab', ar: 'بانادول كولد أند فلو', active: 'Paracetamol + Pseudoephedrine', form: 'أقراص' },
    { trade: 'Telfast 180mg Tab', ar: 'تلفاست 180 مجم للحساسية', active: 'Fexofenadine', form: 'أقراص' },
    { trade: 'Telfast 120mg Tab', ar: 'تلفاست 120 مجم للحساسية', active: 'Fexofenadine', form: 'أقراص' },
    { trade: 'Telfast Syrup', ar: 'تلفاست شراب للحساسية للأطفال', active: 'Fexofenadine', form: 'شراب' },
    { trade: 'Zyrtec 10mg Tab', ar: 'زيرتك 10 مجم للحساسية', active: 'Cetirizine', form: 'أقراص' },
    { trade: 'Zyrtec Drops', ar: 'زيرتك نقط للحساسية للرضع', active: 'Cetirizine', form: 'نقط' },
    { trade: 'Claritin 10mg Tab', ar: 'كلاريتين 10 مجم للحساسية', active: 'Loratadine', form: 'أقراص' },
    { trade: 'Mosedin 10mg Tab', ar: 'موسيدين 10 مجم للحساسية', active: 'Loratadine', form: 'أقراص' },
    { trade: 'Oplex-N Syrup', ar: 'أوبلكس-ن شراب للكحة', active: 'Oxomemazine + Guaifenesin', form: 'شراب' },
    { trade: 'Bronchicum Elixir', ar: 'برونشيكم شراب للكحة', active: 'Thyme + Primula', form: 'شراب' },
    { trade: 'Ivypront Syrup', ar: 'أيفيبرونت شراب أوراق اللبلاب', active: 'Ivy Leaf Extract', form: 'شراب' },
    { trade: 'Mucosolvan Syrup', ar: 'ميوكوسولفان مذيب للبلغم', active: 'Ambroxol', form: 'شراب' },
    { trade: 'All-Vent Syrup', ar: 'أولفنت شراب موسع شعب وطارد بلغم', active: 'Salbutamol + Guaifenesin', form: 'شراب' },
    { trade: 'Ventolin Inhaler', ar: 'فنتولين بخاخ موسع للشعب', active: 'Salbutamol', form: 'بخاخ' },
    { trade: 'Farcolin Respirator Sol', ar: 'فاركولين محلول جلسات استنشاق', active: 'Salbutamol', form: 'استنشاق' },
    { trade: 'Pulmicort 0.5mg Nebules', ar: 'بالميكورت أمبولات استنشاق', active: 'Budesonide', form: 'استنشاق' },
    { trade: 'Singulair 10mg Tab', ar: 'سينجولير 10 مجم لحساسية الصدر', active: 'Montelukast', form: 'أقراص' },
    { trade: 'Otrivin Adult Nasal Drops', ar: 'أوتريفين نقط للأنف للكبار', active: 'Xylometazoline', form: 'نقط' },
    { trade: 'Otrivin Baby Saline', ar: 'أوتريفين سالين للرضع', active: 'Sodium Chloride', form: 'نقط' },
    { trade: 'Nasonex Nasal Spray', ar: 'نازونكس بخاخ للجيوب الأنفية', active: 'Mometasone', form: 'بخاخ' },
    // 5. الأمراض المزمنة (الضغط، السكر، القلب، الكوليسترول، العظام، الأعصاب، المراهم والقطرات)
    { trade: 'Concor 5mg Tab', ar: 'كونكور 5 مجم أقراص للضغط', active: 'Bisoprolol', form: 'أقراص' },
    { trade: 'Concor 2.5mg Tab', ar: 'كونكور 2.5 مجم أقراص', active: 'Bisoprolol', form: 'أقراص' },
    { trade: 'BisoCard 5mg Tab', ar: 'بيزوكارد 5 مجم أقراص', active: 'Bisoprolol', form: 'أقراص' },
    { trade: 'Capoten 25mg Tab', ar: 'كابوتين 25 مجم أقراص', active: 'Captopril', form: 'أقراص' },
    { trade: 'Tritace 5mg Tab', ar: 'تريتاس 5 مجم أقراص', active: 'Ramipril', form: 'أقراص' },
    { trade: 'Norvasc 5mg Tab', ar: 'نورفاسك 5 مجم أقراص', active: 'Amlodipine', form: 'أقراص' },
    { trade: 'Alkapress 5mg Tab', ar: 'ألكابريس 5 مجم أقراص', active: 'Amlodipine', form: 'أقراص' },
    { trade: 'Exforge 5/160mg Tab', ar: 'إكسفورج 5/160 مجم للضغط', active: 'Amlodipine + Valsartan', form: 'أقراص' },
    { trade: 'Lasix 40mg Tab', ar: 'لازيكس 40 مجم مدر للبول', active: 'Furosemide', form: 'أقراص' },
    { trade: 'Aspocid 75mg Tab', ar: 'أسبوسيد 75 مجم للسيولة', active: 'Acetylsalicylic Acid', form: 'أقراص' },
    { trade: 'Jusprin 81mg Tab', ar: 'جوسبرين 81 مجم للسيولة', active: 'Acetylsalicylic Acid', form: 'أقراص' },
    { trade: 'Plavix 75mg Tab', ar: 'بلافيكس 75 مجم للسيولة', active: 'Clopidogrel', form: 'أقراص' },
    { trade: 'Marevan 5mg Tab', ar: 'ماريفان 5 مجم للسيولة', active: 'Warfarin', form: 'أقراص' },
    { trade: 'Glucophage 500mg Tab', ar: 'جلوكوفاج 500 مجم للسكر', active: 'Metformin', form: 'أقراص' },
    { trade: 'Glucophage 1000mg XR Tab', ar: 'جلوكوفاج 1000 ممتد المفعول', active: 'Metformin', form: 'أقراص' },
    { trade: 'Cidophage 500mg Tab', ar: 'سيدوفاج 500 مجم للسكر', active: 'Metformin', form: 'أقراص' },
    { trade: 'Amaryl 2mg Tab', ar: 'أماريل 2 مجم أقراص للسكر', active: 'Glimepiride', form: 'أقراص' },
    { trade: 'Amaryl 3mg Tab', ar: 'أماريل 3 مجم أقراص للسكر', active: 'Glimepiride', form: 'أقراص' },
    { trade: 'Diamicron 60mg MR Tab', ar: 'دياميكرون 60 مجم للسكر', active: 'Gliclazide', form: 'أقراص' },
    { trade: 'Janumet 50/1000mg Tab', ar: 'جانوميت 50/1000 للسكر', active: 'Sitagliptin + Metformin', form: 'أقراص' },
    { trade: 'Mixtard 30 Insulin Vial', ar: 'أنسولين ميكستارد 30 فيال', active: 'Human Insulin 30/70', form: 'حقن' },
    { trade: 'Lantus SoloStar Pen', ar: 'أنسولين لانتوس قلم', active: 'Insulin Glargine', form: 'حقن' },
    { trade: 'Lipitor 20mg Tab', ar: 'ليبيتور 20 مجم للكوليسترول', active: 'Atorvastatin', form: 'أقراص' },
    { trade: 'Ator 20mg Tab', ar: 'أتور 20 مجم للكوليسترول', active: 'Atorvastatin', form: 'أقراص' },
    { trade: 'Crestor 10mg Tab', ar: 'كريستور 10 مجم للكوليسترول', active: 'Rosuvastatin', form: 'أقراص' },
    { trade: 'Eltroxin 50mcg Tab', ar: 'إلتروكسين 50 للغدة الدرقية', active: 'Levothyroxine', form: 'أقراص' },
    { trade: 'Dimra Tab', ar: 'ديمرا أقراص باسط للعضلات', active: 'Methocarbamol + Diclofenac', form: 'أقراص' },
    { trade: 'Myolgin Cap', ar: 'ميولجين كبسول باسط للعضلات', active: 'Chlorzoxazone + Paracetamol', form: 'كبسول' },
    { trade: 'Neuroton Tab', ar: 'نيوروتون أقراص مقوي للأعصاب', active: 'Vitamin B1 + B6 + B12', form: 'أقراص' },
    { trade: 'Milga Advance Tab', ar: 'ميلجا أدفانس أقراص للأعصاب', active: 'Benfotiamine + B6 + B12', form: 'أقراص' },
    { trade: 'Osteocare Tab', ar: 'أوستيوكير كالسيوم وفيتامين د', active: 'Calcium + Magnesium + Vitamin D3', form: 'أقراص' },
    { trade: 'Vidrop Oral Drops', ar: 'فيدروب نقط فيتامين د3 للرضع', active: 'Cholecalciferol', form: 'نقط' },
    { trade: 'Feroglobin Cap', ar: 'فيروجلوبين كبسول حديد للأنيميا', active: 'Iron + Folic Acid + Zinc', form: 'كبسول' },
    { trade: 'Folic Acid 5mg Tab', ar: 'فوليك أسيد 5 مجم للحوامل', active: 'Folic Acid', form: 'أقراص' },
    { trade: 'Fucidin Cream', ar: 'فيوسيدين كريم مضاد حيوي', active: 'Fusidic Acid', form: 'كريم' },
    { trade: 'Mebo Ointment', ar: 'ميبو مرهم للحروق والجروح', active: 'Beta-Sitosterol', form: 'مرهم' },
    { trade: 'Kenacomb Cream', ar: 'كيناكومب كريم مضاد للفطريات', active: 'Triamcinolone + Neomycin + Nystatin', form: 'كريم' },
    { trade: 'Tobradex Eye Drops', ar: 'توبرادكس قطرة للعين', active: 'Tobramycin + Dexamethasone', form: 'قطرة' },
    { trade: 'Tears Naturale Eye Drops', ar: 'تيرز ناتشورال قطرة مرطبة', active: 'Dextran + Hypromellose', form: 'قطرة' }
  ];
  window.MEDICAL_LAB_TESTS = [
    'صورة دم كاملة (CBC)', 'سرعة ترسيب (ESR)', 'معامل الالتهاب (CRP)',
    'سكر صائم (Fasting Blood Sugar)', 'سكر فاطر بعد ساعتين (2hr PP Blood Sugar)', 'سكر تراكمي (HbA1c)',
    'وظائف كبد كاملة (ALT, AST, Bilirubin, Albumin)', 'وظائف كلى كاملة (Urea, Creatinine, Uric Acid)',
    'تحليل دهون كاملة (Lipid Profile: Cholesterol, Triglycerides, HDL, LDL)',
    'تحليل بول كامل (Complete Urine Analysis)', 'تحليل براز كامل (Complete Stool Analysis)',
    'فصيلة الدم وعامل ريسوس (Blood Group & Rh)', 'سيولة وتجلط الدم (PT, PTT, INR)',
    'تحليل الغدة الدرقية (TSH, Free T3, Free T4)', 'تحليل فيتامين د (Vitamin D3)',
    'تحليل مخزون الحديد (Serum Ferritin & Iron)', 'تحليل حمض البوليك النقرس (Uric Acid)',
    'تحليل جرثومة المعدة في البراز (H. Pylori Ag in Stool)', 'اختبار حمل رقمي في الدم (Quantitative Beta-hCG)',
    'فيروسات كبدية ودم (HCV Ab, HBsAg, HIV)', 'مزرعة بول وحساسية للمضادات (Urine Culture & Sensitivity)',
    'تحليل روماتويد (Rheumatoid Factor - RF)', 'تحليل ميكروب سبحي (ASOT)', 'تحليل البروستاتا (Total & Free PSA)'
  ];

  window.MEDICAL_RADIOLOGY_TESTS = [
    'أشعة سينية عادية على الصدر (Chest X-Ray PA)', 'أشعة عادية على العظام / المفاصل (X-Ray)',
    'أشعة تلفزيونية (سونار) على البطن والحوض (Pelvi-Abdominal Ultrasound)',
    'سونار متابعة الحمل والجنين (Obstetric Ultrasound)', 'سونار الغدة الدرقية والرقبة (Neck & Thyroid US)',
    'موجات فوق صوتية على القلب (Echocardiography - إيكو)', 'رسم قلب كهربائي (ECG)',
    'دوبلر ملون على شرايين وأوردة الساقين (Color Doppler)', 'دوبلر على شرايين الرقبة (Carotid Doppler)',
    'أشعة مقطعية على المخ (CT Brain)', 'أشعة مقطعية على الصدر (CT Chest)',
    'أشعة مقطعية على البطن والحوض بالصبغة (CT Abdomen & Pelvis)',
    'رنين مغناطيسي على المخ (MRI Brain)', 'رنين مغناطيسي على الفقرات القطنية / العنقية (MRI Spine)',
    'رنين مغناطيسي على الركبة / المفاصل (MRI Knee / Joint)',
    'أشعة بانوراما على الأسنان (Dental Panorama)', 'أشعة ماموجرام على الثدي (Mammography)',
    'قياس هشاشة العظام (DEXA Scan)'
  ];

  window.RX_QUICK_DOSAGES = [
    'قرص كل 8 ساعات بعد الأكل',
    'قرص كل 12 ساعة بعد الأكل',
    'قرص مرة واحدة يومياً صباحاً',
    'قرص مرة واحدة يومياً قبل الإفطار بنصف ساعة',
    'قرص عند اللزوم (بحد أقصى 3 مرات يومياً)',
    'ملعقة صغيرة (5 مل) كل 8 ساعات',
    'ملعقة صغيرة (5 مل) كل 12 ساعة',
    'أمبول عضل كل 12 ساعة',
    'أمبول عضل مرة واحدة يومياً',
    'نقطتان في كل عين 3 مرات يومياً',
    'دهان موضعي مرتين يومياً'
  ];

  window.RX_QUICK_DURATIONS = [
    '3 أيام', '5 أيام', '7 أيام (أسبوع)', '10 أيام', '14 يوماً (أسبوعين)', 'شهر واحد (علاج مزمن)', 'عند اللزوم'
  ];

  // فحص الرقم القومي في قاعدة بيانات المؤسسة (رب الأسرة + الزوجة + جميع الأبناء المسجلين)
  window.lookupFamilyEligibilityByNationalId = async function(rawNid) {
    const nid = String(rawNid || '').replace(/\D/g, '').trim();
    if (nid.length !== 14 || !window.supabaseClient) return { found: false };

    const { data: headMatch } = await window.supabaseClient
      .from('families')
      .select('id, tracking_code, head_name, national_id, status, village')
      .eq('national_id', nid)
      .maybeSingle();

    if (headMatch) {
      return {
        found: true,
        relation: 'رب الأسرة نفسه',
        headName: headMatch.head_name,
        trackingCode: headMatch.tracking_code || 'مسجل',
        status: headMatch.status,
        isApproved: headMatch.status === 'approved',
        village: headMatch.village || ''
      };
    }

    const { data: allFamilies } = await window.supabaseClient
      .from('families')
      .select('id, tracking_code, head_name, status, village, family_members');

    for (const fam of (allFamilies || [])) {
      const members = Array.isArray(fam.family_members) ? fam.family_members : [];
      const member = members.find(m => String(m.nationalId || m.national_id || '').replace(/\D/g, '') === nid);
      if (member) {
        return {
          found: true,
          relation: `${member.relation || 'فرد بالأسرة'} (${member.name || ''})`,
          headName: fam.head_name,
          trackingCode: fam.tracking_code || 'مسجل',
          status: fam.status,
          isApproved: fam.status === 'approved',
          village: fam.village || ''
        };
      }
    }

    return { found: false };
  };
})();
