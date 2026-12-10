import { api, esc, icon, status, dateLabel, toast } from "./ui.js";
let stream, frame, refreshTimer;
export function stopScanner() {
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  clearInterval(refreshTimer);
}
export async function renderDesk(root, catalog) {
  const facilities = catalog.facilities,
    f = (id) => facilities.find((f) => f.id === id);
  root.innerHTML = `<a class="breadcrumb" href="#/pomoc">${icon("back")} Pomoc i zasady</a><div class="page-intro"><div><div class="eyebrow">CODECAMP · NARZĘDZIE DO PREZENTACJI</div><h1>Stacja demonstracyjna</h1></div></div><div class="notice warning"><b>Publiczne demo obsługi — bez prawdziwych danych.</b> Otwórz ten ekran na drugim urządzeniu pod tym samym adresem. To pomocnicza stacja prezentacji, a nie gotowa aplikacja operatora. Płatności, czas wizyty, opaski, szafki i zwroty są symulowane. Nie otwieramy prawdziwych drzwi.</div><div class="desk-grid"><section class="panel scanner"><h2>${icon("scan")} Sprawdź bilet QR</h2><label class="field-label" for="scanFacility">Obiekt przy wejściu</label><select id="scanFacility">${facilities.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select><label class="check-label"><input id="simulateTime" type="checkbox"><span>Symuluj czas wizyty dla prezentacji (pomija wyłącznie okno czasowe, nadal sprawdza obiekt, płatność, blokadę i jednorazowe wejście)</span></label><button class="btn primary block" id="cameraBtn">${icon("scan")} Włącz kamerę i skanuj QR</button><video id="scannerVideo" muted playsinline hidden></video><canvas id="scanCanvas" hidden></canvas><div id="scanResult" role="status" aria-live="polite"></div><details><summary>Brak kamery? Wklej treść odczytanego QR</summary><form id="manualScan"><label class="field-label" for="scanToken">Treść QR (POLEKCJACH-DEMO:…)</label><input id="scanToken" type="text" autocomplete="off" required><button class="btn block" type="submit">Zweryfikuj bilet</button></form></details><p class="hint">Grupa wchodzi razem. Pierwszy skan zużywa bilet dla wszystkich uczestników. Ponowny skan jest odrzucany. Przy awarii sieci potwierdź wejście z uprawnionym pracownikiem zgodnie z odrębną procedurą.</p></section><section class="panel"><h2>Dostępność i odwołanie wizyty</h2><p class="muted">Wyłączenie zasobu odwołuje dotknięte rezerwacje i pokazuje mieszkańcowi informację o dalszych krokach.</p><form id="blockForm"><label class="field-label" for="blockFacility">Obiekt</label><select id="blockFacility">${facilities.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select><label class="field-label" for="blockReason">Powód blokady</label><input id="blockReason" type="text" minlength="5" maxlength="500" placeholder="np. awaria instalacji, uszkodzona nawierzchnia" required><p class="hint" id="impactCount"></p><button class="btn danger block" type="submit">Wyłącz obiekt i odwołaj wizyty · demo</button></form><div id="activeBlocks"></div></section><section class="panel"><h2>Wejścia, opaski i szafki</h2><p class="hint">Wydanie i zwrot są symulowane. Koniec rezerwacji nie zwalnia zajętej szafki.</p><div id="deskBookings"></div></section><section class="panel"><h2>Zgłoszenia mieszkańców</h2><p class="hint">Zweryfikuj stan obiektu, zbierz dokumentację i umożliw wyjaśnienia. Brak automatycznych opłat za szkody.</p><div id="deskReports"></div></section><section class="panel full"><h2>Historia demonstracji</h2><div id="deskEvents"></div></section></div>`;
  let desk;
  const stages = ["Zgłoszona", "Weryfikacja", "Wyjaśnienia", "Rozstrzygnięta"];
  function impacted() {
    if (!desk) return;
    const id = document.getElementById("blockFacility").value;
    const n = desk.reservations.filter(
      (r) =>
        r.facility === id &&
        ["held", "pending", "failed", "confirmed"].includes(r.status),
    ).length;
    document.getElementById("impactCount").textContent =
      `Blokada dotknie ${n} rezerwacji. Zostaną zachowane ze statusem odwołania. Powiadomienia i zwroty są wyłącznie demonstracyjne.`;
  }
  async function refresh() {
    desk = await api("/demo/desk");
    if (!document.getElementById("deskBookings")) return;
    document.getElementById("deskBookings").innerHTML = desk.reservations.length
      ? desk.reservations
          .map(
            (r) =>
              `<article class="desk-item">${status(r)}<h3>${esc(f(r.facility).name)}</h3><p>${dateLabel(r.date)} · ${r.time} · ${r.people} os. · PL-${r.id.slice(0, 8).toUpperCase()}</p>${r.used ? `<p>Wejście zapisane · cała grupa (${r.people} os.)</p>` : ""}${r.locker ? `<p>${r.locker === "returned" ? "Opaska zwrócona, szafka zwolniona." : `Opaska / szafka ${esc(r.locker)} · wydana`}</p>` : ""}${r.used && ["basen", "hala"].includes(r.facility) ? (r.locker && r.locker !== "returned" ? `<button class="btn" data-desk="locker" data-id="${r.id}" data-op="return">Potwierdź zwrot i pustą szafkę · demo</button>` : !r.locker && r.status === "confirmed" ? `<button class="btn" data-desk="locker" data-id="${r.id}" data-op="issue">Wydaj opaskę i szafkę · demo</button>` : "") : ""}${r.refund ? `<p>${esc(r.refund)}</p>` : ""}</article>`,
          )
          .join("")
      : '<p class="muted">Brak rezerwacji. Zarezerwuj obiekt na urządzeniu mieszkańca.</p>';
    document.getElementById("deskReports").innerHTML = desk.reports.length
      ? desk.reports
          .map(
            (r) =>
              `<article class="desk-item"><span class="status ${r.urgent ? "pending" : ""}">${r.urgent ? "PILNE · " : ""}${esc(r.status)}</span><h3>${esc(f(r.facility).name)} · ${esc(r.place)}</h3><p>${esc(r.description)}</p>${r.photo ? `<img src="${r.photo}" alt="Dokumentacja zgłoszonej usterki">` : ""}<div class="inline-actions">${stages.indexOf(r.status) < 3 ? `<button class="btn" data-desk="report" data-id="${r.id}" data-status="${stages[stages.indexOf(r.status) + 1]}">Przejdź do: ${stages[stages.indexOf(r.status) + 1]}</button>` : ""}<button class="btn danger" data-desk="report-block" data-facility="${r.facility}">Przygotuj blokadę zasobu</button></div><p class="hint">Sprawa ${r.id.slice(0, 8)}. Kolejne etapy są symulacją pracy operatora; nie ustalają automatycznie winy.</p></article>`,
          )
          .join("")
      : '<p class="muted">Brak zgłoszeń. Mieszkaniec może zgłosić problem z ekranu biletu.</p>';
    document.getElementById("activeBlocks").innerHTML = desk.blocks
      .map(
        (b) =>
          `<div class="notice error"><b>${esc(f(b.facility).name)}</b><br>${esc(b.reason)}<br><button class="btn" data-desk="unblock" data-id="${b.facility}">Przywróć dostępność · demo</button></div>`,
      )
      .join("");
    document.getElementById("deskEvents").innerHTML =
      desk.events
        .slice(0, 15)
        .map(
          (e) =>
            `<div class="summary-line"><span>${esc(e.action)}</span><small>${esc(e.created)} UTC</small></div>`,
        )
        .join("") ||
      '<p class="muted">Tutaj pojawią się rezerwacje, skany i wydania opasek.</p>';
    impacted();
  }
  await refresh();
  refreshTimer = setInterval(() => refresh().catch(() => {}), 4000);
  document.getElementById("blockFacility").onchange = impacted;
  document.getElementById("blockForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    const id = document.getElementById("blockFacility").value;
    const reason = document.getElementById("blockReason").value;
    if (
      !confirm("Wyłączyć zasób i odwołać wszystkie dotknięte rezerwacje demo?")
    )
      return;
    btn.disabled = true;
    try {
      const r = await api("/demo/block/" + id, { reason });
      toast(`Obiekt wyłączony. Odwołane rezerwacje: ${r.affected}.`);
      await refresh();
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  };
  async function scan(raw) {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    document.getElementById("scannerVideo").hidden = true;
    const result = document.getElementById("scanResult");
    try {
      const token = raw.trim().replace(/^POLEKCJACH-DEMO:/, "");
      const r = await api("/demo/scan", {
        token,
        facility: document.getElementById("scanFacility").value,
        simulateTime: document.getElementById("simulateTime").checked,
      });
      result.innerHTML = `<div class="scan-result"><b>${icon("check")} ${esc(r.message)}</b><br>${r.people} os. · ${esc(f(r.facility).name)}${r.simulatedTime ? "<br>Symulowany czas wizyty." : ""}</div>`;
      await refresh();
    } catch (err) {
      result.innerHTML = `<div class="scan-result error"><b>Wejście niedozwolone</b><br>${esc(err.message)}</div>`;
    }
  }
  document.getElementById("manualScan").onsubmit = async (e) => {
    e.preventDefault();
    await scan(document.getElementById("scanToken").value);
  };
  document.getElementById("cameraBtn").onclick = async () => {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((t) => t.stop());
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Kamera wymaga HTTPS i zgody przeglądarki. Użyj bezpiecznego adresu demo lub wklej treść QR.",
        );
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      const video = document.getElementById("scannerVideo");
      video.hidden = false;
      video.srcObject = stream;
      await video.play();
      const canvas = document.getElementById("scanCanvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const loop = () => {
        if (!stream || !video.isConnected) return;
        if (video.readyState >= 2) {
          canvas.width = Math.min(video.videoWidth, 720);
          canvas.height = Math.round(
            (video.videoHeight * canvas.width) / video.videoWidth,
          );
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(image.data, image.width, image.height);
          if (code) {
            scan(code.data);
            return;
          }
        }
        frame = requestAnimationFrame(loop);
      };
      loop();
    } catch (err) {
      toast(err.message);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };
  root.onclick = async (e) => {
    const el = e.target.closest("[data-desk]");
    if (!el) return;
    el.disabled = true;
    try {
      switch (el.dataset.desk) {
        case "locker":
          await api("/demo/locker/" + el.dataset.id, { action: el.dataset.op });
          toast(
            el.dataset.op === "issue"
              ? "Opaska wydana · symulacja"
              : "Zwrot i zwolnienie szafki potwierdzone · symulacja",
          );
          break;
        case "report":
          await api("/demo/reports/" + el.dataset.id, {
            status: el.dataset.status,
          });
          break;
        case "report-block":
          document.getElementById("blockFacility").value = el.dataset.facility;
          document.getElementById("blockReason").value =
            "Uszkodzenie zgłoszone przez mieszkańca — kontrola obiektu";
          impacted();
          document
            .getElementById("blockForm")
            .scrollIntoView({ behavior: "smooth" });
          break;
        case "unblock":
          await api("/demo/block/" + el.dataset.id, undefined, "DELETE");
          toast(
            "Dostępność przywrócona. Odwołane rezerwacje pozostają w historii.",
          );
          break;
      }
      await refresh();
    } catch (err) {
      toast(err.message);
    } finally {
      el.disabled = false;
    }
  };
}
