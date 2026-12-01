(function () {
  "use strict";

  var TYPE_LABELS = {
    retailer: "Loja",
    marketplace: "Marketplace",
    manufacturer: "Fabricante",
    other: "Outra"
  };

  var settings = null;
  var elements = {};
  var toastTimer = null;
  var draggedId = null;
  var saveChain = Promise.resolve();

  function $(id) {
    return document.getElementById(id);
  }

  function shoppingUrl(url) {
    try {
      var parsed = new URL(url);
      var host = parsed.hostname.toLowerCase();
      if (host === "shopping.google.com") {
        return !parsed.pathname.startsWith("/product/");
      }
      if (host !== "www.google.com" && host !== "www.google.com.br") {
        return false;
      }
      if (parsed.pathname === "/shopping" || parsed.pathname.indexOf("/shopping/") === 0) {
        return parsed.pathname.indexOf("/shopping/product/") !== 0;
      }
      return (
        parsed.pathname === "/search" &&
        (parsed.searchParams.get("udm") === "28" || parsed.searchParams.get("tbm") === "shop")
      );
    } catch (error) {
      return false;
    }
  }

  function typeLabel(type) {
    return TYPE_LABELS[type] || TYPE_LABELS.other;
  }

  function splitList(value) {
    return String(value || "")
      .split(/[,;\n]+/)
      .map(function (item) {
        return item.trim();
      })
      .filter(Boolean);
  }

  function showToast(message) {
    if (!elements.toast) {
      return;
    }
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      elements.toast.classList.remove("show");
    }, 1600);
  }

  function persist(options) {
    var opts = options || {};
    saveChain = saveChain
      .catch(function () {
        /* Keep the queue alive after a failed write. */
      })
      .then(function () {
        return VitrineSettings.save(settings);
      });
    return saveChain
      .then(function () {
        if (opts.render) {
          render();
        }
        showToast("Salvo");
      })
      .catch(function (error) {
        showToast("Não foi possível salvar");
        console.error("[Vitrine]", error);
      });
  }

  function updateStatus() {
    if (!settings || !elements.status) {
      return;
    }
    var on = settings.enabled && settings.mode !== "original";
    elements.status.classList.toggle("is-on", on);
    elements.status.classList.toggle("is-off", !on);

    if (!settings.enabled) {
      elements.statusTitle.textContent = "Desativada";
      elements.statusText.textContent = "O Google Shopping mantém a ordem original.";
      return;
    }
    if (settings.mode === "original") {
      elements.statusTitle.textContent = "Ordem original";
      elements.statusText.textContent = "Sua lista está salva, mas não está sendo aplicada.";
      return;
    }

    elements.statusTitle.textContent = "Priorização ativa";
    elements.statusText.textContent = "As lojas da sua lista aparecem primeiro; as demais continuam disponíveis.";

    if (browser.tabs && browser.tabs.query) {
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then(function (tabs) {
          var tab = tabs && tabs[0];
          if (tab && tab.url && shoppingUrl(tab.url)) {
            elements.statusTitle.textContent = "Priorização ativa nesta aba";
            elements.statusText.textContent = "Resultados do Google Shopping identificados.";
          } else if (tab && tab.url) {
            elements.statusText.textContent = "Abra o Google Shopping para ver a reordenação.";
          }
        })
        .catch(function () {
          /* URL access is optional. */
        });
    }
  }

  function noteFor(store) {
    if (store.type === "marketplace") {
      return "Marketplace: o vendedor pode ser terceiro. O selo indica prioridade, não reputação.";
    }
    if (store.type === "manufacturer") {
      return "Loja de fabricante na sua lista. A prioridade é definida por você.";
    }
    return "Loja direta na sua lista. A prioridade é definida por você.";
  }

  function moveStore(id, targetIndex) {
    var index = settings.stores.findIndex(function (store) {
      return store.id === id;
    });
    if (index < 0) {
      return;
    }
    var clamped = Math.max(0, Math.min(settings.stores.length - 1, targetIndex));
    if (index === clamped) {
      return;
    }
    var moved = settings.stores.splice(index, 1)[0];
    settings.stores.splice(clamped, 0, moved);
    persist({ render: true });
  }

  function updateStore(id, patch) {
    var store = settings.stores.find(function (item) {
      return item.id === id;
    });
    if (!store) {
      return;
    }
    Object.keys(patch).forEach(function (key) {
      store[key] = patch[key];
    });
    persist({ render: false });
  }

  function removeStore(id) {
    var store = settings.stores.find(function (item) {
      return item.id === id;
    });
    if (!store) {
      return;
    }
    settings.stores = settings.stores.filter(function (item) {
      return item.id !== id;
    });
    persist({ render: true });
    showToast(store.name + " removida");
  }

  function createStoreNode(store, index, total) {
    var fragment = document.importNode(elements.template.content, true);
    var node = fragment.querySelector(".store");
    node.dataset.id = store.id;
    node.dataset.type = store.type;
    node.draggable = true;

    var order = node.querySelector(".order-input");
    order.value = String(index + 1);
    order.max = String(total);
    order.setAttribute("aria-label", "Prioridade de " + store.name);

    node.querySelector(".store-name").textContent = store.name;
    var pill = node.querySelector(".type-pill");
    pill.textContent = typeLabel(store.type);
    pill.dataset.type = store.type;

    node.querySelector(".edit-name").value = store.name;
    node.querySelector(".edit-aliases").value = (store.aliases || []).join(", ");
    node.querySelector(".edit-domains").value = (store.domains || []).join(", ");
    node.querySelector(".edit-type").value = store.type;

    var note = node.querySelector(".store-note");
    note.textContent = noteFor(store);
    note.dataset.type = store.type;

    var up = node.querySelector("[data-act='up']");
    var down = node.querySelector("[data-act='down']");
    up.disabled = index === 0;
    down.disabled = index === total - 1;

    return node;
  }

  function renderList() {
    elements.storeList.replaceChildren();
    elements.emptyState.hidden = settings.stores.length > 0;
    settings.stores.forEach(function (store, index) {
      elements.storeList.appendChild(createStoreNode(store, index, settings.stores.length));
    });
    elements.storeCount.textContent =
      settings.stores.length === 1 ? "1 loja" : settings.stores.length + " lojas";
  }

  function render() {
    if (!settings) {
      return;
    }
    elements.enabled.checked = settings.enabled;
    elements.marketplaceLast.checked = settings.marketplaceLast !== false;
    var mode = document.querySelector("input[name='mode'][value='" + settings.mode + "']");
    if (mode) {
      mode.checked = true;
    }
    renderList();
    updateStatus();
  }

  function handleListClick(event) {
    var button = event.target.closest("button[data-act]");
    if (!button) {
      return;
    }
    var item = button.closest(".store");
    if (!item) {
      return;
    }
    var id = item.dataset.id;
    var index = settings.stores.findIndex(function (store) {
      return store.id === id;
    });
    if (index < 0) {
      return;
    }
    var action = button.dataset.act;
    if (action === "up") {
      moveStore(id, index - 1);
    } else if (action === "down") {
      moveStore(id, index + 1);
    } else if (action === "remove") {
      removeStore(id);
    }
  }

  function handleListChange(event) {
    var item = event.target.closest(".store");
    if (!item) {
      return;
    }
    var id = item.dataset.id;
    var store = settings.stores.find(function (entry) {
      return entry.id === id;
    });
    if (!store) {
      return;
    }

    if (event.target.classList.contains("order-input")) {
      var value = parseInt(event.target.value, 10);
      if (Number.isFinite(value)) {
        moveStore(id, value - 1);
      } else {
        render();
      }
      return;
    }
    if (event.target.classList.contains("edit-name")) {
      var name = event.target.value.trim();
      if (!name) {
        render();
        return;
      }
      var oldName = store.name;
      var aliases = (store.aliases || []).filter(function (alias) {
        return alias !== oldName;
      });
      if (aliases.indexOf(name) < 0) {
        aliases.unshift(name);
      }
      updateStore(id, { name: name, aliases: aliases });
      render();
      return;
    }
    if (event.target.classList.contains("edit-aliases")) {
      updateStore(id, { aliases: splitList(event.target.value) });
      return;
    }
    if (event.target.classList.contains("edit-domains")) {
      updateStore(id, { domains: splitList(event.target.value) });
      return;
    }
    if (event.target.classList.contains("edit-type")) {
      updateStore(id, { type: event.target.value });
      render();
    }
  }

  function handleDragStart(event) {
    var item = event.target.closest(".store");
    if (!item) {
      return;
    }
    draggedId = item.dataset.id;
    item.classList.add("dragging");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggedId);
    }
  }

  function handleDragOver(event) {
    if (!draggedId) {
      return;
    }
    var item = event.target.closest(".store");
    if (!item) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
  }

  function handleDrop(event) {
    if (!draggedId) {
      return;
    }
    var item = event.target.closest(".store");
    if (!item) {
      return;
    }
    event.preventDefault();
    var targetIndex = settings.stores.findIndex(function (store) {
      return store.id === item.dataset.id;
    });
    moveStore(draggedId, targetIndex);
    draggedId = null;
  }

  function handleDragEnd() {
    draggedId = null;
    document.querySelectorAll(".store.dragging").forEach(function (item) {
      item.classList.remove("dragging");
    });
  }

  function handleAdd(event) {
    event.preventDefault();
    if (!settings) {
      return;
    }
    var form = event.currentTarget;
    var data = new FormData(form);
    var name = String(data.get("name") || "").trim();
    var type = String(data.get("type") || "retailer");
    var aliases = splitList(data.get("aliases"));
    var domains = splitList(data.get("domains"));

    if (!name) {
      elements.addError.textContent = "Informe o nome da loja.";
      return;
    }
    var normalized = VitrineNormalize.text(name);
    var duplicate = settings.stores.some(function (store) {
      return VitrineNormalize.text(store.name) === normalized;
    });
    if (duplicate) {
      elements.addError.textContent = "Essa loja já está na lista.";
      return;
    }
    if (!aliases.length) {
      aliases = [name];
    }
    var store = VitrineDefaults.newStore({ name: name, type: type, aliases: aliases, domains: domains });
    if (!store) {
      elements.addError.textContent = "Não foi possível criar a loja.";
      return;
    }
    settings.stores.push(store);
    elements.addError.textContent = "";
    persist({ render: true });
    form.reset();
    elements.addPanel.open = false;
    elements.toggleAdd.setAttribute("aria-expanded", "false");
    showToast("Loja adicionada");
  }

  function resetSettings() {
    if (!window.confirm("Restaurar a lista padrão da Vitrine? Suas alterações serão substituídas.")) {
      return;
    }
    settings = VitrineDefaults.defaultSettings();
    persist({ render: true });
    showToast("Padrões restaurados");
  }

  function bind() {
    elements.enabled.addEventListener("change", function () {
      settings.enabled = elements.enabled.checked;
      persist({ render: false });
      updateStatus();
    });

    document.querySelectorAll("input[name='mode']").forEach(function (input) {
      input.addEventListener("change", function () {
        if (!input.checked) {
          return;
        }
        settings.mode = input.value;
        persist({ render: false });
        updateStatus();
      });
    });

    elements.marketplaceLast.addEventListener("change", function () {
      settings.marketplaceLast = elements.marketplaceLast.checked;
      persist({ render: false });
    });

    elements.toggleAdd.addEventListener("click", function () {
      var open = !elements.addPanel.open;
      elements.addPanel.open = open;
      elements.toggleAdd.setAttribute("aria-expanded", String(open));
      if (open) {
        elements.newName.focus();
      }
    });

    elements.storeList.addEventListener("click", handleListClick);
    elements.storeList.addEventListener("change", handleListChange);
    elements.storeList.addEventListener("dragstart", handleDragStart);
    elements.storeList.addEventListener("dragover", handleDragOver);
    elements.storeList.addEventListener("drop", handleDrop);
    elements.storeList.addEventListener("dragend", handleDragEnd);

    elements.addForm.addEventListener("submit", handleAdd);
    elements.reset.addEventListener("click", resetSettings);

    elements.openShopping.addEventListener("click", function () {
      var url = "https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br";
      if (browser.tabs && browser.tabs.create) {
        browser.tabs.create({ url: url });
      } else {
        window.open(url, "_blank", "noopener");
      }
    });
  }

  function init() {
    elements = {
      enabled: $("enabled"),
      marketplaceLast: $("marketplaceLast"),
      status: $("status"),
      statusTitle: $("statusTitle"),
      statusText: $("statusText"),
      storeList: $("storeList"),
      storeCount: $("storeCount"),
      emptyState: $("emptyState"),
      template: $("storeTemplate"),
      addPanel: $("addPanel"),
      toggleAdd: $("toggleAdd"),
      addForm: $("addForm"),
      addError: $("addError"),
      newName: $("newName"),
      reset: $("reset"),
      openShopping: $("openShopping"),
      toast: $("toast"),
      version: $("version")
    };

    var manifest = browser.runtime.getManifest();
    elements.version.textContent = "Vitrine " + manifest.version;

    VitrineSettings.load().then(function (loaded) {
      settings = loaded;
      render();
      bind();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
