/*
 * Time Autarky Gauge for Home Assistant Lovelace.
 * Delegates period selection and statistics calculation to HA's built-in
 * statistic card, then renders its calculated mean as ha-gauge.
 */
class TimeAutarkieGauge extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = undefined;
    this._hass = undefined;
    this._statisticCard = undefined;
    this._value = undefined;
    this._error = undefined;
    this._generation = 0;
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("time-autarkie-gauge: 'entity' is required");
    }
    if (config.stat_type && config.stat_type !== "mean") {
      throw new Error("time-autarkie-gauge supports stat_type: mean only");
    }

    this._config = {
      name: "Zeitautarkie",
      icon: "mdi:clock-check-outline",
      min: 0,
      max: 100,
      collection_key: "energy_pv_auswertung",
      green: 80,
      yellow: 50,
      ...config,
    };
    this._renderShell();
    this._createStatisticCard();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._statisticCard) this._statisticCard.hass = hass;
    this._refresh();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._createStatisticCard();
  }

  disconnectedCallback() {
    this._generation++;
    this._statisticCard?.remove();
    this._statisticCard = undefined;
  }

  async _createStatisticCard() {
    if (!this._config || this._statisticCard) return;

    const generation = ++this._generation;
    await customElements.whenDefined("hui-statistic-card");
    if (generation !== this._generation || !this.isConnected) return;

    const card = document.createElement("hui-statistic-card");
    card.setConfig({
      entity: this._config.entity,
      stat_type: "mean",
      energy_date_selection: true,
      period: { calendar: { period: "month" } },
      collection_key: this._config.collection_key,
    });

    // The native card subscribes to the same selected energy collection.
    // Read its calculated raw statistic after its reactive updates.
    const originalRequestUpdate = card.requestUpdate.bind(card);
    card.requestUpdate = (...args) => {
      const result = originalRequestUpdate(...args);
      queueMicrotask(() => this._readStatisticValue(card));
      return result;
    };

    card.hass = this._hass;
    card.style.display = "none";
    this._statisticCard = card;
    this.shadowRoot.append(card);
    this._refresh();
  }

  _readStatisticValue(card) {
    if (this._statisticCard !== card) return;
    this._value = card._value;
    this._error = card._error;
    this._refresh();
  }

  _renderShell() {
    this.shadowRoot.innerHTML = [
      "<style>",
      ":host{display:block;height:100%}",
      "ha-card{box-sizing:border-box;min-height:180px;height:100%;padding:16px;display:flex;align-items:center;justify-content:center;flex-direction:column;position:relative;overflow:hidden}",
      "ha-gauge{width:100%;max-width:250px;direction:ltr}",
      ".name{margin-top:8px;width:100%;text-align:center;line-height:initial;color:var(--secondary-text-color);font-size:var(--ha-font-size-m)}",
      ".message{color:var(--secondary-text-color);text-align:center}",
      ".error{color:var(--error-color)}",
      "</style>",
      "<ha-card><div class='content'></div></ha-card>",
    ].join("");
    this._content = this.shadowRoot.querySelector(".content");
    this._refresh();
  }

  _refresh() {
    if (!this._content || !this._config) return;
    this._content.replaceChildren();

    if (this._error) {
      const error = document.createElement("div");
      error.className = "message error";
      error.textContent = this._error;
      this._content.append(error);
      return;
    }

    if (typeof this._value !== "number" || !Number.isFinite(this._value)) {
      const loading = document.createElement("div");
      loading.className = "message";
      loading.textContent = "Statistik wird geladen …";
      this._content.append(loading);
      return;
    }

    const gauge = document.createElement("ha-gauge");
    gauge.min = Number(this._config.min);
    gauge.max = Number(this._config.max);
    gauge.value = this._value;
    gauge.label = "%";
    gauge.formatOptions = { maximumFractionDigits: 1 };
    if (this._hass?.locale) gauge.locale = this._hass.locale;
    gauge.style.setProperty("--gauge-color", this._severityColor(this._value));

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = this._config.name;
    this._content.append(gauge, name);
  }

  _severityColor(value) {
    if (value >= Number(this._config.green)) return "var(--success-color)";
    if (value >= Number(this._config.yellow)) return "var(--warning-color)";
    return "var(--error-color)";
  }

  getCardSize() {
    return 3;
  }
}

if (!customElements.get("time-autarkie-gauge")) {
  customElements.define("time-autarkie-gauge", TimeAutarkieGauge);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "time-autarkie-gauge",
  name: "Zeitautarkie Gauge",
  description: "Zeigt den mean-Statistikwert der Energie-Datumsauswahl als Halbkreis.",
});
