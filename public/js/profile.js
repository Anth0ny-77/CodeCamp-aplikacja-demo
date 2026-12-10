// Konto demo: ksywka, opis i zdjęcie profilowe zapisane TYLKO w pamięci przeglądarki na tym telefonie
// (localStorage). Nic nie trafia na serwer, nie ma hasła ani e-maila. „Usuń konto” czyści wszystko.
const KEY = "x.profile";

export function getProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    return p && typeof p.nick === "string" ? p : null;
  } catch {
    return null;
  }
}
function saveProfile(p) {
  localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("x:profile"));
}
function deleteProfile() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("x:profile"));
}

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat())
    if (c != null && c !== false)
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2800);
}

function avatar(p, size) {
  if (p?.avatar)
    return h("img", {
      class: "avatar",
      src: p.avatar,
      alt: "",
      width: size,
      height: size,
      style: `width:${size}px;height:${size}px`,
    });
  return h(
    "span",
    {
      class: "avatar",
      "aria-hidden": "true",
      style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px`,
    },
    (p?.nick?.[0] || "?").toUpperCase(),
  );
}

// Zdjęcie: przycięte do kwadratu 256 px i zapisane jako mały JPEG. Ponowne zakodowanie usuwa EXIF (w tym GPS).
async function squareJpeg(file, size = 256) {
  if (!file || !/^image\//.test(file.type))
    throw new Error("Wybierz plik ze zdjęciem.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error("Nie udało się odczytać zdjęcia.");
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    return c.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

let defaultIcon = null;
export function paintProfileButton() {
  const btn = document.getElementById("profileBtn");
  if (defaultIcon == null) defaultIcon = btn.innerHTML; // ikonka ludzika z index.html
  const p = getProfile();
  if (p) btn.replaceChildren(avatar(p, 36));
  else btn.innerHTML = defaultIcon;
  btn.setAttribute("aria-label", p ? `Konto: ${p.nick}` : "Konto");
}

export function renderProfile(root) {
  const p = getProfile();
  if (!p) return renderCreate(root);
  let draft = { ...p };
  const nick = h("input", {
    id: "pf-nick",
    type: "text",
    maxlength: "24",
    value: p.nick,
    autocomplete: "nickname",
  });
  const bio = h("textarea", {
    id: "pf-bio",
    maxlength: "160",
    rows: "3",
    placeholder: "Kilka słów o sobie (opcjonalnie)",
  });
  bio.value = p.bio || "";
  const pic = h("div", { class: "pf-pic" });
  const file = h("input", {
    id: "pf-photo",
    type: "file",
    accept: "image/*",
    class: "sr-only",
    onchange: async () => {
      const f = file.files[0];
      file.value = "";
      if (!f) return;
      try {
        draft.avatar = await squareJpeg(f);
        paintPic();
      } catch (e) {
        toast(e.message);
      }
    },
  });
  function paintPic() {
    pic.replaceChildren(
      avatar(draft, 88),
      h(
        "div",
        { class: "pf-pic-actions" },
        h(
          "label",
          { class: "btn", for: "pf-photo" },
          draft.avatar ? "Zmień zdjęcie" : "Dodaj zdjęcie",
        ),
        draft.avatar
          ? h(
              "button",
              {
                class: "btn",
                type: "button",
                onclick: () => {
                  draft.avatar = null;
                  paintPic();
                },
              },
              "Usuń zdjęcie",
            )
          : null,
      ),
    );
  }
  paintPic();
  root.replaceChildren(
    h(
      "form",
      {
        class: "profile",
        onsubmit: (e) => {
          e.preventDefault();
          const n = nick.value.trim();
          if (n.length < 2) return toast("Ksywka: 2–24 znaki.");
          saveProfile({
            ...draft,
            nick: n,
            bio: bio.value.trim().slice(0, 160),
          });
          toast("Zapisano");
          renderProfile(root);
        },
      },
      h("h2", {}, "Konto"),
      pic,
      file,
      h("label", { class: "field-label", for: "pf-nick" }, "Ksywka"),
      nick,
      h("label", { class: "field-label", for: "pf-bio" }, "Opis"),
      bio,
      h("button", { class: "btn primary block", type: "submit" }, "Zapisz"),
      h(
        "p",
        { class: "hint" },
        "Konto demo: dane są zapisane tylko na tym telefonie, w tej przeglądarce. Nic nie trafia na serwer. Zdjęcie jest przycinane i zmniejszane, bez danych o miejscu zrobienia.",
      ),
      h(
        "button",
        {
          class: "btn danger block",
          type: "button",
          onclick: () => {
            if (!confirm("Usunąć konto demo z tego telefonu?")) return;
            deleteProfile();
            toast("Konto usunięte");
            renderProfile(root);
          },
        },
        "Usuń konto",
      ),
    ),
  );
}

function renderCreate(root) {
  const nick = h("input", {
    id: "pf-new-nick",
    type: "text",
    maxlength: "24",
    autocomplete: "nickname",
    placeholder: "np. Ola",
  });
  root.replaceChildren(
    h(
      "form",
      {
        class: "profile",
        onsubmit: (e) => {
          e.preventDefault();
          const n = nick.value.trim();
          if (n.length < 2) return toast("Ksywka: 2–24 znaki.");
          saveProfile({
            nick: n,
            bio: "",
            avatar: null,
            createdAt: new Date().toISOString(),
          });
          toast("Konto utworzone");
          renderProfile(root);
        },
      },
      h("div", { class: "pf-empty" }, avatar(null, 88)),
      h("h2", {}, "Załóż konto demo"),
      h(
        "p",
        { class: "hint" },
        "Wystarczy ksywka. Konto zapisuje się tylko na tym telefonie: bez hasła, e-maila i serwera.",
      ),
      h("label", { class: "field-label", for: "pf-new-nick" }, "Ksywka"),
      nick,
      h(
        "button",
        { class: "btn primary block", type: "submit" },
        "Utwórz konto",
      ),
    ),
  );
}
