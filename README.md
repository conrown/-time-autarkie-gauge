# Zeitautarkie Gauge for Home Assistant

A custom Lovelace card that displays a sensor's mean statistic as a semicircle and follows Home Assistant's built-in energy-date-selection card through the same collection_key.

## Lovelace configuration

Replace the Zeitautarkie statistic card with:

    - type: custom:time-autarkie-gauge
      entity: sensor.sh15t_sungrow_zeitautarkie_basis
      name: Zeitautarkie
      collection_key: energy_pv_auswertung
      min: 0
      max: 100
      green: 75
      yellow: 50
      info: Zeigt den mittleren Zeitautarkie-Wert für den oben ausgewählten Zeitraum.

The card uses HA's native hui-statistic-card internally as the statistic and date-selection adapter. Its raw mean value is rendered by HA's semicircular ha-gauge component. The gauge updates in place to avoid visual reloads on ordinary state updates.

The info option controls the explanatory text shown by the information icon.

## Resource

For a HACS Dashboard repository, publish time-autarkie-gauge.js in the repository. HACS can install and manage the frontend resource. For external hosting, use a stable HTTPS URL to this file as the JavaScript module resource.

## Compatibility note

The implementation reads the private _value and _error fields of the built-in hui-statistic-card. These fields are present in Home Assistant frontend 20261125.4, but are internal details and may change in a future frontend release. Recheck the custom card after frontend upgrades.
