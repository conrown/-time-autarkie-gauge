# Zeitautarkie Gauge for Home Assistant

A custom Lovelace card that displays a sensor's mean statistic as a semicircle and follows Home Assistant's built-in energy-date-selection card through the same collection_key.

## Lovelace configuration

Replace the Zeitautarkie statistic card with:

    - type: custom:time-autarkie-gauge
      entity: sensor.sh15t_sungrow_zeitautarkie_basis
      name: Zeitautarkie
      icon: mdi:clock-check-outline
      min: 0
      max: 100
      stat_type: mean
      collection_key: energy_pv_auswertung
      green: 80
      yellow: 50

The card uses HA's native hui-statistic-card internally as the statistic and date-selection adapter. The native card subscribes to the same energy collection, so its statistic follows the selected date range. The gauge renders the resulting raw mean.

## Resource

For a HACS Dashboard repository, publish time-autarkie-gauge.js in the repository. HACS can install and manage the frontend resource. For external hosting, use a stable HTTPS URL to this file as the JavaScript module resource.

## Compatibility note

The implementation reads the private _value and _error fields of the built-in hui-statistic-card. These fields are present in Home Assistant frontend 20261125.4, but are internal details and may change in a future frontend release. Recheck the custom card after frontend upgrades.
