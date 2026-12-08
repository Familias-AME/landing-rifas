import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";

export function CampaignPrizesEditor({
  title, subtitle, prizes, mainPrizeId, onTitleChange, onSubtitleChange, onDescriptionChange,
  onMainChange, onMove, onRemove, onAdd,
}) {
  const instructionsId = useId();
  const listRef = useRef(null);
  const gesture = useRef(null);
  const focusIndex = useRef(null);
  const [preview, setPreview] = useState(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => () => cancelAnimationFrame(gesture.current?.frame), []);

  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    listRef.current.children[focusIndex.current]?.querySelector("button")?.focus();
    focusIndex.current = null;
  }, [prizes]);

  function movePrize(from, to, keepFocus = false) {
    if (from === to || to < 0 || to >= prizes.length) return;
    if (keepFocus) focusIndex.current = to;
    onMove(from, to);
    setAnnouncement(`Premio movido de la posición ${from + 1} a la ${to + 1}.`);
  }

  function startDrag(event, index) {
    if (!event.isPrimary || event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      from: index,
      to: index,
      startY: event.clientY,
      y: event.clientY,
      active: false,
      frame: null,
    };
  }

  function trackDrag(event) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.y = event.clientY;
    if (!drag.active && Math.abs(drag.y - drag.startY) >= 5) {
      drag.active = true;
      setPreview({ from: drag.from, to: drag.to });
      updateDragTarget();
    }
  }

  function destinationAt(y) {
    const rows = Array.from(listRef.current.children);
    const destination = rows.findIndex((row) => y < row.getBoundingClientRect().bottom);
    return destination === -1 ? rows.length - 1 : destination;
  }

  function updateDragTarget() {
    const drag = gesture.current;
    const list = listRef.current;
    if (!drag?.active || !list) return;

    const bounds = list.getBoundingClientRect();
    const edge = 56;
    if (drag.y < edge && bounds.top < edge) {
      window.scrollBy(0, -Math.ceil((edge - drag.y) / 4));
    } else if (drag.y > window.innerHeight - edge && bounds.bottom > window.innerHeight - edge) {
      window.scrollBy(0, Math.ceil((drag.y - window.innerHeight + edge) / 4));
    }

    const to = destinationAt(drag.y);
    if (to !== drag.to) {
      drag.to = to;
      setPreview({ from: drag.from, to });
    }

    drag.frame = requestAnimationFrame(updateDragTarget);
  }

  function finishDrag(event, drop = false) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.frame !== null) cancelAnimationFrame(drag.frame);
    gesture.current = null;
    setPreview(null);

    if (drop && drag.active) movePrize(drag.from, destinationAt(event.clientY));
  }

  function onReorderKey(event, index) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    movePrize(index, index + (event.key === "ArrowUp" ? -1 : 1), true);
  }

  return (
    <fieldset class="grid min-w-0 gap-3 rounded-xl border border-fame-black/15 p-4 sm:col-span-2">
      <legend class="px-1 text-sm font-bold text-fame-black">Premios</legend>
      <label class="grid gap-1 text-sm font-bold text-fame-black">
        Título de la sección
        <input required value={title} onInput={(event) => onTitleChange(event.currentTarget.value)} class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
      </label>

      <label class="grid gap-1 text-sm font-bold text-fame-black">
        Subtítulo de la sección
        <textarea rows="2" value={subtitle} onInput={(event) => onSubtitleChange(event.currentTarget.value)} class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
        <span class="text-xs font-normal text-fame-black/65">Dejalo vacío para ocultarlo.</span>
      </label>

      {prizes.length > 1 && (
        <p id={instructionsId} class="text-xs text-fame-black/65">
          Arrastrá los premios para ordenarlos o usá ↑ y ↓ sobre el control de arrastre.
        </p>
      )}

      <ol ref={listRef} class="grid gap-2">
        {prizes.map(({ id, description }, index) => (
          <li
            key={id}
            class={`relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-2 rounded-xl border border-fame-black/15 p-2.5
              ${preview?.from === index ? "opacity-50" : ""}
              ${preview?.to === index && preview.from !== index
                ? `after:pointer-events-none after:absolute after:inset-x-0 after:h-0.5 after:rounded-full after:bg-fame-green-dark ${preview.from > index ? "after:-top-1.5" : "after:-bottom-1.5"}`
                : ""}`}
          >
            <button
              type="button"
              disabled={prizes.length < 2}
              aria-label={`Reordenar premio ${index + 1}`}
              aria-describedby={prizes.length > 1 ? instructionsId : undefined}
              onPointerDown={(event) => startDrag(event, index)}
              onPointerMove={trackDrag}
              onPointerUp={(event) => finishDrag(event, true)}
              onPointerCancel={finishDrag}
              onLostPointerCapture={finishDrag}
              onKeyDown={(event) => onReorderKey(event, index)}
              class="grid h-9 w-8 touch-none cursor-grab select-none place-items-center self-center rounded-lg text-xl leading-none text-fame-black/60 hover:bg-fame-soft/25 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-fame-green-dark disabled:cursor-default disabled:opacity-30"
            >
              <span aria-hidden="true">⠿</span>
            </button>
            <div class="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <label class="grid gap-1 text-sm font-bold text-fame-black">
                {index + 1}º Premio
                <input required value={description} onInput={(event) => onDescriptionChange(id, event.currentTarget.value)} class="min-w-0 rounded-lg border border-fame-black/15 px-3 py-2 font-normal" />
              </label>
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs sm:pb-1">
                <label class="inline-flex min-h-7 items-center gap-1.5">
                  <input type="radio" name="mainPrize" checked={mainPrizeId === id} onChange={() => onMainChange(id)} class="accent-fame-green-dark" />
                  Premio principal
                </label>
                <button type="button" onClick={() => onRemove(id)} aria-label={`Quitar premio ${index + 1}`} class="min-h-7 rounded-lg border border-fame-danger/30 px-2 text-fame-danger">Quitar</button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <span role="status" class="sr-only">{announcement}</span>
      <button type="button" onClick={onAdd} class="justify-self-start rounded-lg border border-fame-black/20 px-3 py-1 text-sm font-bold">Agregar premio</button>
    </fieldset>
  );
}
