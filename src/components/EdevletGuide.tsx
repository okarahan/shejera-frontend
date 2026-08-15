import { useState } from "react";
import {
  IMPORT_GUIDE,
  guideImageUrl,
  type ExportPlatform,
} from "../import-guide/edevletGuide";

function MediaPlaceholder({
  filename,
  label,
}: {
  filename: string;
  label: string;
}) {
  return (
    <div className="edevlet-guide__placeholder" role="img" aria-label={label}>
      <span>{label}</span>
      <code>{filename}</code>
    </div>
  );
}

function GuideMedia({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [missing, setMissing] = useState(false);
  const filename = src.replace("/import-guide/", "");

  if (missing) {
    return <MediaPlaceholder filename={filename} label="Görsel eklenecek" />;
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      onError={() => setMissing(true)}
    />
  );
}

export function DisclaimerStep() {
  return (
    <div className="edevlet-guide">
      <p className="edevlet-guide__intro edevlet-guide__intro--choice">
        Soyağacı görseliniz hazırsa{" "}
        <span className="edevlet-guide__action-ref edevlet-guide__action-ref--skip">
          Atla
        </span>
        ’ya tıklayın. Yoksa{" "}
        <span className="edevlet-guide__action-ref edevlet-guide__action-ref--next">
          Devam
        </span>
        ’a tıklayın.
      </p>
    </div>
  );
}

export function EdevletOpenStep() {
  const guide = IMPORT_GUIDE;

  return (
    <div className="edevlet-guide">
      <h3 className="edevlet-guide__title">{guide.edevletTitle}</h3>
      <p className="edevlet-guide__intro">{guide.edevletBody}</p>
      <p className="edevlet-guide__cta">
        <a
          className="edevlet-login-btn"
          href={guide.serviceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="edevlet-login-btn__icon" aria-hidden>
            <img
              src={guideImageUrl(guide.serviceButtonIcon)}
              alt=""
              width={16}
              height={12}
            />
          </span>
          <span className="edevlet-login-btn__label">{guide.serviceLabel}</span>
        </a>
        <span className="muted">{guide.edevletNote}</span>
      </p>
    </div>
  );
}

export function ExportDemoStep() {
  const guide = IMPORT_GUIDE;
  const [platform, setPlatform] = useState<ExportPlatform>("mobile");
  const content = guide.exportByPlatform[platform];

  return (
    <div className="edevlet-guide">
      <h3 className="edevlet-guide__title">{guide.exportTitle}</h3>
      <p className="edevlet-guide__intro">{content.body}</p>

      <div
        className="edevlet-guide__platform-tabs"
        role="tablist"
        aria-label="Cihaz türü"
      >
        <button
          type="button"
          role="tab"
          id="export-tab-mobile"
          aria-selected={platform === "mobile"}
          aria-controls="export-panel"
          className={`edevlet-guide__platform-tab${platform === "mobile" ? " edevlet-guide__platform-tab--active" : ""}`}
          onClick={() => setPlatform("mobile")}
        >
          Mobil
        </button>
        <button
          type="button"
          role="tab"
          id="export-tab-web"
          aria-selected={platform === "web"}
          aria-controls="export-panel"
          className={`edevlet-guide__platform-tab${platform === "web" ? " edevlet-guide__platform-tab--active" : ""}`}
          onClick={() => setPlatform("web")}
        >
          Web
        </button>
      </div>

      <div
        id="export-panel"
        role="tabpanel"
        aria-labelledby={
          platform === "mobile" ? "export-tab-mobile" : "export-tab-web"
        }
      >
        <figure className="edevlet-guide__demo">
          <GuideMedia
            key={content.gif}
            className="edevlet-guide__gif"
            src={guideImageUrl(content.gif)}
            alt={content.gifAlt}
          />
        </figure>
      </div>
    </div>
  );
}
