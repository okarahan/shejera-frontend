const BUTTON_TR: Record<string, string> = {
  Cancel: "Vazgeç",
  Submit: "Kaydet",
  Delete: "Sil",
  Accept: "Onayla",
  "Remove Relation": "Bağı kaldır",
  "Cancel Remove Relation": "Kaldırmayı iptal et",
  "Keep children with current person": "Çocuklar bu kişide kalsın",
  "Keep children with spouse": "Çocuklar eşte kalsın",
};

const SPOUSE_REMOVE_EN =
  "You are removing a spouse relationship. Since there are shared children, please choose which parent should keep them in the family tree.";

const SPOUSE_REMOVE_TR =
  "Eş bağını kaldırıyorsun. Ortak çocuklar olduğu için kimin yanında kalacaklarını seç.";

function compactText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function setButtonText(el: Element, text: string): void {
  if (el.querySelector("svg")) return;
  el.textContent = text;
}

function localizeButtons(root: ParentNode): void {
  root
    .querySelectorAll(
      ".f3-cancel-btn, .f3-delete-btn, .f3-remove-relative-btn, .f3-modal-accept, .f3-modal-cancel, .f3-modal-options .f3-btn",
    )
    .forEach((el) => {
      const key = compactText(el.textContent ?? "");
      if (BUTTON_TR[key]) setButtonText(el, BUTTON_TR[key]);
    });
}

function localizeGenderLabels(root: ParentNode): void {
  root.querySelectorAll(".f3-radio-group label").forEach((label) => {
    const input = label.querySelector("input");
    if (!input) return;
    const next =
      input.value === "F" ? "Kadın" : input.value === "M" ? "Erkek" : null;
    if (!next) return;
    for (const node of [...label.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE && compactText(node.textContent ?? "")) {
        node.textContent = ` ${next}`;
      }
    }
  });
}

function localizeModalCopy(root: ParentNode): void {
  root.querySelectorAll(".f3-modal-content-inner p").forEach((p) => {
    const text = compactText(p.textContent ?? "");
    if (text === SPOUSE_REMOVE_EN || text.startsWith("You are removing a spouse")) {
      p.textContent = SPOUSE_REMOVE_TR;
    }
  });
}

function localizeHistory(root: ParentNode): void {
  const back = root.querySelector(".f3-back-button");
  if (back && !back.getAttribute("aria-label")) {
    back.setAttribute("aria-label", "Geri al");
    back.setAttribute("title", "Geri al");
  }
  const forward = root.querySelector(".f3-forward-button");
  if (forward && !forward.getAttribute("aria-label")) {
    forward.setAttribute("aria-label", "Yinele");
    forward.setAttribute("title", "Yinele");
  }
}

/** Replace family-chart's hardcoded English UI with Turkish. */
export function localizeFamilyChartUi(root: ParentNode): void {
  localizeButtons(root);
  localizeGenderLabels(root);
  localizeModalCopy(root);
  localizeHistory(root);
}

export function localizeFamilyChartForm(
  cont: HTMLElement,
  formCreator: unknown,
): void {
  localizeFamilyChartUi(cont);

  const flags =
    formCreator && typeof formCreator === "object"
      ? (formCreator as {
          addRelativeActive?: boolean;
          removeRelativeActive?: boolean;
        })
      : {};

  const addBtn = cont.querySelector(".f3-add-relative-btn");
  if (addBtn && "addRelativeActive" in flags) {
    const active = Boolean(flags.addRelativeActive);
    const label = active ? "Ekleme iptal" : "Yakın ekle";
    addBtn.setAttribute("aria-label", label);
    addBtn.setAttribute("title", label);
  }

  const removeBtn = cont.querySelector(".f3-remove-relative-btn");
  if (removeBtn && "removeRelativeActive" in flags) {
    const active = Boolean(flags.removeRelativeActive);
    removeBtn.setAttribute(
      "aria-label",
      active ? "Kaldırmayı iptal et" : "Bağı kaldır",
    );
  }
}

/** Keep a single sidebar form; Cancel must not switch to the read-only info view. */
export function wireFamilyChartForm(
  cont: HTMLElement,
  formCreator: unknown,
  closeForm: () => void,
): boolean {
  localizeFamilyChartForm(cont, formCreator);

  const creator =
    formCreator && typeof formCreator === "object"
      ? (formCreator as {
          new_rel?: boolean;
          editable?: boolean;
          onCancel?: () => void;
        })
      : null;
  const isNewRel = Boolean(creator && "new_rel" in creator);
  const editable = Boolean(creator?.editable);

  if (!isNewRel && !editable) {
    queueMicrotask(closeForm);
    return false;
  }

  cont.querySelector(".f3-edit-btn")?.remove();

  const cancel = cont.querySelector(".f3-cancel-btn");
  if (cancel instanceof HTMLElement) {
    const fresh = cancel.cloneNode(true) as HTMLElement;
    cancel.replaceWith(fresh);
    fresh.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isNewRel && creator?.onCancel) {
        creator.onCancel();
        return;
      }
      closeForm();
    });
  }

  return true;
}

export function keepSingleFamilyChartForm(host: HTMLElement): void {
  const wrap = host.querySelector(".f3-form-cont");
  if (!wrap) return;
  const panes = [...wrap.querySelectorAll(":scope > div")];
  panes.slice(0, -1).forEach((el) => el.remove());
}

export function observeFamilyChartUi(host: HTMLElement): () => void {
  localizeFamilyChartUi(host);
  keepSingleFamilyChartForm(host);
  let frame = 0;
  const observer = new MutationObserver(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      localizeFamilyChartUi(host);
      keepSingleFamilyChartForm(host);
    });
  });
  observer.observe(host, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
