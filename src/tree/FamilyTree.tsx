import { useEffect, useRef } from "react";
import * as f3 from "family-chart";
import type { Datum } from "family-chart";
import "family-chart/styles/family-chart.css";
import type { Family, Individual } from "../api/types";
import { shejeraCardInnerHtml } from "./shejeraCardHtml";
import {
  pickFocusPersonId,
  personLabelFromDatum,
  toFamilyChartData,
} from "./toFamilyChartData";
import {
  observeFamilyChartUi,
  wireFamilyChartForm,
  localizeFamilyChartUi,
} from "./localizeFamilyChart";

type Chart = ReturnType<typeof f3.createChart>;
type EditTree = ReturnType<Chart["editTree"]>;

const ADD_REL_LABELS = {
  father: "Baba",
  mother: "Anne",
  spouse: "Eş",
  son: "Oğul",
  daughter: "Kız",
};

const FORM_FIELDS = [
  { id: "first name", type: "text", label: "Ad" },
  { id: "last name", type: "text", label: "Soyad" },
  { id: "birthday", type: "text", label: "Doğum" },
  { id: "death", type: "text", label: "Ölüm" },
  { id: "birthPlace", type: "text", label: "Doğum yeri" },
];

interface FamilyTreeProps {
  individuals: Individual[];
  families: Family[];
  canWrite: boolean;
  initialMainId?: string | null;
  onCommitChanges?: (data: Datum[]) => Promise<Map<string, string> | void>;
  onCommitError?: (message: string) => void;
}

function showFullDepth(chart: Chart, mainId: string): void {
  const max = chart.getMaxDepth(mainId);
  chart.setAncestryDepth(Math.max(max.ancestry, 1));
  chart.setProgenyDepth(Math.max(max.progeny, 1));
}

function homePersonId(
  individuals: Individual[],
  families: Family[],
  initialMainId: string | null,
): string | null {
  if (initialMainId && individuals.some((d) => d.id === initialMainId)) {
    return initialMainId;
  }
  return pickFocusPersonId(individuals, families);
}

export function FamilyTree({
  individuals,
  families,
  canWrite,
  initialMainId = null,
  onCommitChanges,
  onCommitError,
}: FamilyTreeProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const editRef = useRef<EditTree | null>(null);
  const persisting = useRef(false);
  const persistAgain = useRef(false);
  const onCommitRef = useRef(onCommitChanges);
  const onErrorRef = useRef(onCommitError);
  onCommitRef.current = onCommitChanges;
  onErrorRef.current = onCommitError;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || individuals.length === 0) return;

    const data = toFamilyChartData(individuals, families);
    const chart = f3.createChart(host, data);
    const card = chart
      .setOrientationVertical()
      .setShowSiblingsOfMain(true)
      .setSingleParentEmptyCard(false)
      .setCardXSpacing(270)
      .setCardYSpacing(190)
      .setTransitionTime(400)
      .setCardHtml();
    card.setStyle("imageRect");
    card.setCardInnerHtmlCreator((d) => shejeraCardInnerHtml(d));
    card.setMiniTree(true);

    const mainId = homePersonId(individuals, families, initialMainId) ?? data[0].id;
    chart.updateMainId(mainId);
    showFullDepth(chart, mainId);

    const edit = chart
      .editTree()
      .setFields(FORM_FIELDS)
      .setAddRelLabels(ADD_REL_LABELS)
      .setLinkExistingRelConfig({
        linkRelLabel: (d: Datum) => personLabelFromDatum(d),
        title: "Mevcut kişiyi bağla",
        select_placeholder: "Kişi seç",
      })
      .absolute();

    if (canWrite) {
      edit
        .setEditFirst(true)
        .setCanEdit(() => true)
        .setCanAdd(() => ({ parent: true, spouse: true, child: true }))
        .setCanDelete((d: Datum) => (d.rels.children ?? []).length === 0);
      edit.setOnChange(() => {
        void persistFromChart();
      });
    } else {
      edit.setNoEdit();
    }

    edit.setOnFormCreation(({ cont, form_creator }) => {
      if (!canWrite) {
        localizeFamilyChartUi(cont);
        return;
      }
      wireFamilyChartForm(cont, form_creator, () => edit.closeForm());
    });
    edit.setCardClickOpen(card);
    chart.updateTree({ initial: true });
    chartRef.current = chart;
    editRef.current = edit;
    const stopLocalize = observeFamilyChartUi(host);

    async function persistFromChart() {
      if (!onCommitRef.current || !editRef.current) return;
      if (persisting.current) {
        persistAgain.current = true;
        return;
      }
      persisting.current = true;
      try {
        do {
          persistAgain.current = false;
          const exported = f3.formatData(editRef.current.exportData()) as Datum[];
          const idMap = await onCommitRef.current(exported);
          const live = chartRef.current;
          const currentMain = live?.getMainDatum()?.id;
          if (live && idMap && currentMain && idMap.has(currentMain)) {
            const nextId = idMap.get(currentMain)!;
            if (nextId !== currentMain) live.updateMainId(nextId);
          }
        } while (persistAgain.current);
      } catch (err) {
        onErrorRef.current?.(
          err instanceof Error ? err.message : "Kaydetme başarısız",
        );
      } finally {
        persisting.current = false;
      }
    }

    return () => {
      stopLocalize();
      editRef.current?.destroy();
      editRef.current = null;
      chartRef.current = null;
      host.innerHTML = "";
    };
    // Chart is created once per mount; data sync is a separate effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWrite]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const data = toFamilyChartData(individuals, families);
    if (data.length === 0) return;
    chart.updateData(data);
    let mainId = chart.getMainDatum()?.id;
    if (!mainId || !data.some((d) => d.id === mainId)) {
      mainId = homePersonId(individuals, families, initialMainId) ?? data[0].id;
      chart.updateMainId(mainId);
    }
    showFullDepth(chart, mainId);
    chart.updateTree({ tree_position: "inherit" });
  }, [individuals, families, initialMainId]);

  function resetView() {
    const chart = chartRef.current;
    if (!chart || individuals.length === 0) return;
    const mainId =
      homePersonId(individuals, families, initialMainId) ?? individuals[0].id;
    chart.updateMainId(mainId);
    showFullDepth(chart, mainId);
    editRef.current?.closeForm();
    chart.updateTree({ tree_position: "fit" });
  }

  return (
    <div className="family-chart-shell">
      <div ref={hostRef} className="f3 f3-cont family-chart" />
      {individuals.length > 0 && (
        <button
          type="button"
          className="family-chart-reset"
          onClick={resetView}
          title="Tüm ağacı göster"
        >
          Tümünü göster
        </button>
      )}
    </div>
  );
}
