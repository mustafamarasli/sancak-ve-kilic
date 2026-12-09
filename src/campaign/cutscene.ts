export type SceneKind = 'village' | 'siege' | 'river' | 'battle' | 'sea';

export interface Cutscene {
  readonly scene: SceneKind;
  readonly year: string;
  readonly intro: string;
  readonly outro: string;
}

/** Görev başına ara sahne: sahne türü, yıl ve kısa giriş/kapanış metni. */
export const cutscenes: Readonly<Record<number, Cutscene>> = {
  1: {
    scene: 'village', year: '1299',
    intro: 'Söğüt’te küçük bir uç beyliği filizleniyor. Osman Bey’in obasını büyütmek, ocakları çoğaltmak ve yurdu sağlam temellere oturtmak gerek.',
    outro: 'Köy artık kasabaya dönüştü. Uç beyliğinin adı komşu diyarlarda duyulmaya başladı.',
  },
  2: {
    scene: 'siege', year: '1326',
    intro: 'Bursa yıllardır kuşatma altında. Orhan Bey surların ardındaki şehri almak için son hamleyi yapmaya hazırlanıyor.',
    outro: 'Bursa düştü ve beyliğin yeni başkenti oldu. Çarşılar, hanlar ve camiler yükselmeye başladı.',
  },
  3: {
    scene: 'river', year: '1354',
    intro: 'Süleyman Paşa’nın akıncıları boğazı geçti. Rumeli’deki köprübaşı tutulursa yeni bir ufuk açılacak.',
    outro: 'Köprübaşı sağlam. Rumeli’ye açılan kapı artık Osmanlı’nın elinde.',
  },
  4: {
    scene: 'battle', year: '1389',
    intro: 'Kosova Ovası’nda Balkan ittifakının ordusu toplandı. Sultan Murad saflarını düzenliyor.',
    outro: 'Kosova’da zafer kazanıldı; ancak Sultan Murad savaş alanında şehit düştü. Taht Yıldırım Bayezid’e geçti.',
  },
  5: {
    scene: 'siege', year: '1396',
    intro: 'Haçlı ordusu Niğbolu önlerine dayandı. Yardım gelene kadar mevzileri tutmak şart.',
    outro: 'Yıldırım Bayezid’in ordusu yetişti ve haçlılar dağıldı. Niğbolu kurtuldu.',
  },
  6: {
    scene: 'village', year: '1402',
    intro: 'Ankara yenilgisinin ardından ülke dağınık. Ambarları doldurmak ve devleti yeniden ayağa kaldırmak gerek.',
    outro: 'Ambarlar doldu, düzen geri geldi. Fetret yılları geride kalıyor.',
  },
  7: {
    scene: 'battle', year: '1444',
    intro: 'Varna’da iki haçlı ordusu birleşmeye çalışıyor. Sultan II. Murad yeniden sefere çıktı.',
    outro: 'Varna’da haçlı ordusu bozguna uğradı. Balkanlar’daki tehlike uzun süre bertaraf edildi.',
  },
  8: {
    scene: 'sea', year: '1453',
    intro: 'Genç Sultan Mehmed, Konstantinopolis’in kalın surları önünde. Toplar hazır, gemiler Haliç’e indirildi.',
    outro: '29 Mayıs 1453: şehir fethedildi. Bir çağ kapandı, yeni bir çağ açıldı.',
  },
};
