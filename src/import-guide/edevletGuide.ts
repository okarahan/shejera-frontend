/**
 * Step-by-step e-Devlet export guide inside the import dialog.
 *
 * Media under `public/import-guide/`:
 * - `e-devlet-icon.png` — small flag/"e" icon (MHRS-style login button)
 * - `export-demo-mobile.gif` — phone / app recording
 * - `export-demo-web.gif` — desktop browser recording
 */

export type ExportPlatform = "mobile" | "web";

export interface ExportPlatformGuide {
  body: string;
  gif: string;
  gifAlt: string;
}

export interface ImportGuideContent {
  edevletTitle: string;
  edevletBody: string;
  edevletNote: string;
  /** Official NVI service on e-Devlet Kapısı */
  serviceUrl: string;
  /** Button label, matching common e-Devlet entry buttons (e.g. MHRS). */
  serviceLabel: string;
  /** Small icon inside the left strip of the button */
  serviceButtonIcon: string;
  exportTitle: string;
  exportByPlatform: Record<ExportPlatform, ExportPlatformGuide>;
}

export const IMPORT_GUIDE: ImportGuideContent = {
  edevletTitle: "e-Devlet’te hizmeti aç",
  edevletBody:
    "Aşağıdaki düğme Nüfus ve Vatandaşlık İşleri’nin “Soyağacı Görüntüleme” sayfasını yeni sekmede açar. Giriş yoksa e-Devlet şifresi, e-İmza veya mobil imza ister.",
  edevletNote:
    "Yalnızca yönlendirme yapılır; Shejera’ya kimlik veya ağaç verisi aktarılmaz.",
  serviceUrl: "https://www.turkiye.gov.tr/soyagaci-goruntuleme-5886",
  serviceLabel: "e-Devlet ile Giriş",
  serviceButtonIcon: "e-devlet-icon.png",
  exportTitle: "Görseli kaydet",
  exportByPlatform: {
    mobile: {
      body: "e-Devlet uygulamasından soyağacını aç ve indir. Aşağıda tarif edilmekte.",
      gif: "export-demo-mobile.gif",
      gifAlt: "Mobilde e-Devlet soyağacı görselini kaydetme",
    },
    web: {
      body: "e-Devlet’te soyağacını aç ve indir. Aşağıda tarif edilmekte.",
      gif: "export-demo-web.gif",
      gifAlt: "Web’de e-Devlet soyağacı görselini kaydetme",
    },
  },
};

export function guideImageUrl(filename: string): string {
  return `/import-guide/${filename}`;
}
