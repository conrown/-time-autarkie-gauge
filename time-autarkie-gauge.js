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
    this._lastGaugeColor = undefined;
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
      info: "Zeigt den mittleren Zeitautarkie-Wert für den oben ausgewählten Zeitraum.",
      min: 0,
      max: 100,
      collection_key: "energy_pv_auswertung",
      green: 75,
      yellow: 50,
      ...config,
    };

    this._renderShell();
    if (this._statisticCard) {
      this._configureStatisticCard(this._statisticCard);
    }
    this._createStatisticCard();
    this._refresh();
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
    this._configureStatisticCard(card);

    // Reuse HA's native date-selection subscription and statistic calculation.
    // Read the calculated value after reactive changes, without rebuilding the
    // visible gauge for every Home Assistant state update.
    const originalRequestUpdate = card.requestUpdate.bind(card);
    card.requestUpdate = (...args) => {
      const result = originalRequestUpdate(...args);
      queueMicrotask(() => this._readStatisticValue(card));
      return result;
    };

    card.hass = this._hass;
    card.style.display = "none";
    this._statisticCard = card;
    this._adapter.append(card);
    this._refresh();
  }

  _configureStatisticCard(card) {
    card.setConfig({
      entity: this._config.entity,
      stat_type: "mean",
      energy_date_selection: true,
      period: { calendar: { period: "month" } },
      collection_key: this._config.collection_key,
    });
    if (this._hass) card.hass = this._hass;
  }

  _readStatisticValue(card) {
    if (this._statisticCard !== card) return;

    const nextValue = card._value;
    const nextError = card._error;
    if (Object.is(this._value, nextValue) && this._error === nextError) return;

    this._value = nextValue;
    this._error = nextError;
    this._refresh();
  }

  _renderShell() {
    if (this._card) return;

    this.shadowRoot.innerHTML = [
      "<style>",
      ":host{display:block;height:100%}",
      "ha-card{box-sizing:border-box;min-height:180px;height:100%;padding:16px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}",
      ".content{box-sizing:border-box;width:100%;height:100%;flex:1;display:flex;align-items:center;justify-content:center;flex-direction:column}",
      "ha-gauge{display:block;width:100%;max-width:100%;direction:ltr}",
      "ha-gauge[hidden]{display:none!important}",
      ".name{margin-top:8px;width:100%;text-align:center;line-height:initial;color:var(--secondary-text-color);font-size:var(--ha-font-size-l)}",
      ".message{color:var(--secondary-text-color);text-align:center}",
      ".error{color:var(--error-color)}",
      ".info-button{position:absolute;z-index:1;top:4px;inset-inline-end:4px;width:40px;height:40px;padding:4px;border:0;border-radius:50%;background:transparent;color:var(--secondary-text-color);display:flex;align-items:center;justify-content:center;cursor:pointer}",
      ".info-button:hover{color:var(--primary-text-color);background:var(--secondary-background-color)}",
      ".info-button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}",
      ".info-button ha-icon{--mdc-icon-size:32px;width:32px;height:32px}",
      "</style>",
      "<ha-card>",
      "<button id='info' class='info-button' type='button' aria-label='Information zur Zeitautarkie'><ha-icon icon='mdi:information-outline'></ha-icon></button>",
      "<ha-tooltip for='info' trigger='hover focus click' placement='left'></ha-tooltip>",
      "<div class='content'>",
      "<div class='message' hidden></div>",
      "<ha-gauge hidden></ha-gauge>",
      "<div class='name' hidden></div>",
      "</div>",
      "<div class='adapter'></div>",
      "</ha-card>",
    ].join("");

    this._card = this.shadowRoot.querySelector("ha-card");
    this._content = this.shadowRoot.querySelector(".content");
    this._message = this.shadowRoot.querySelector(".message");
    this._gauge = this.shadowRoot.querySelector("ha-gauge");
    this._name = this.shadowRoot.querySelector(".name");
    this._tooltip = this.shadowRoot.querySelector("ha-tooltip");
    this._adapter = this.shadowRoot.querySelector(".adapter");

    this._gauge.min = Number(this._config.min);
    this._gauge.max = Number(this._config.max);
    this._gauge.label = "%";
    this._gauge.formatOptions = { maximumFractionDigits: 1 };

    this._refresh();
  }

  _refresh() {
    if (!this._content || !this._config) return;

    this._name.textContent = this._config.name;
    this._tooltip.textContent = this._config.info;
    this._gauge.min = Number(this._config.min);
    this._gauge.max = Number(this._config.max);
    if (this._hass?.locale && this._gauge.locale !== this._hass.locale) {
      this._gauge.locale = this._hass.locale;
    }

    if (this._error) {
      this._message.className = "message error";
      this._message.textContent = this._error;
      this._message.hidden = false;
      this._gauge.hidden = true;
      this._name.hidden = true;
      return;
    }

    if (typeof this._value !== "number" || !Number.isFinite(this._value)) {
      this._message.className = "message";
      this._message.textContent = "Statistik wird geladen …";
      this._message.hidden = false;
      this._gauge.hidden = true;
      this._name.hidden = true;
      return;
    }

    this._message.hidden = true;
    this._gauge.hidden = false;
    this._name.hidden = false;

    if (!Object.is(this._gauge.value, this._value)) {
      this._gauge.value = this._value;
    }

    const color = this._severityColor(this._value);
    if (this._lastGaugeColor !== color) {
      this._gauge.style.setProperty("--gauge-color", color);
      this._lastGaugeColor = color;
    }
  }

  _severityColor(value) {
    // Match Home Assistant's built-in energy self-sufficiency gauge.
    if (value > Number(this._config.green)) return "var(--success-color)";
    if (value < Number(this._config.yellow)) return "var(--warning-color)";
    return "var(--info-color)";
  }

  getCardSize() {
    return 4;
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
