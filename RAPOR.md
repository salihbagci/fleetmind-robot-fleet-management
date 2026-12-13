# FleetMind 2.0 | React ile Web Geliştirme
Salih Bağcı · TNC Group / Software Persona

## Amaç
Bir operatör, altı mobil robotun paylaştığı bir depoda taşıma isteklerini öncelik sırasına göre yönetir. React arayüzü istasyonları, planlanan yolları, pil seviyelerini ve görev durumlarını tek ekranda gösterir. Simülasyon gerçek robotlara komut göndermez.

## Karar akışı
FastAPI sunucusu her simülasyon saniyesinde uygun robotları değerlendirir. Pil seviyesi %25 veya altında olan boş robot önce uygun bir şarj noktası arar. Yüksek öncelikli görevler öne geçer. Hedef doluysa sıradaki uygulanabilir görev değerlendirilir. PathForge A* algoritması, rafları ve engelleri hesaba katarak en kısa erişilebilir yolu hesaplar. Eşitlikte düşük robot numarası seçilir. Görev tamamlanınca robot kendi park alanına yönelir.

## Canlı sunum
1. Zamanı durdur. B2 için önce normal, sonra acil görev oluştur. Kuyruktaki sırayı göster.
2. 1× ile başlat. AMR-03 üzerindeki hedef ve tahmini varış süresini incele.
3. Engel düzenleme modunda rotanın birkaç hücre ilerisine tıkla. Sonraki adımda değişen rotayı göster. Aynı hücreye tekrar tıklayarak engeli kaldır.
4. AMR-06'nın düşük pil nedeniyle şarja yönelmesini göster. Analitik ekranında yoğunluk haritasını ve robot başına görev sayısını yorumla.

## Bulgular ve sınırlar
On iki test yol değişimi, öncelik, rezervasyon, şarj ve arıza gibi davranışları sınar. Trafik haritası hücre geçiş sayılarını gösterir. Pil tüketimi metre başına 0,18 yüzde puanı olarak modellenir. Saatlik hız kısa oturumlarda dalgalanabilir. Risk skoru sentetik örneklerle çalışan bir k-NN gösterimidir. Operasyonel güvenilirliği doğrulanmamıştır. Robotların sabit sıra ile hareketi bazı yerleşimlerde kilitlenmeye neden olabilir. Olay geçmişi SQLite üzerinde tutulur. Kuyruk ve harita değişiklikleri oturumla sınırlıdır.
