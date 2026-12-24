# Rolling and ominous clouds, and the coastal wave cloud

2026-12-24, after "more different cloud types, rolling clouds, ominous clouds ... a wave cloud in the evenings, with ocean moisture at a standstill". Code: `js/phenomena/forms.js`.

## What the sources say

| Cloud | Said about it | Drawn as |
|---|---|---|
| Marine layer | sea cloud under an inversion, with level tops; pushes inland when pressure aloft eases; hills stop it or let it spill over | a sheet from 0.24 to about 0.55 km with a leaning front to about 1 km |
| Roll cloud (volutus) | long, low, detached tube that seems to roll about its own axis; often on a storm's gust front | radius about 0.5 km, centre 0.85 km, turning, 3.6 km off |
| Shelf cloud (arcus) | low wedge on a gust front, joined to the storm above; dark, torn underside | bowed wedge in ledges, lip at 0.4 km, 3.2 km off, darkening the light below it |
| Asperitas | waves in a cloud base, smooth or dappled; cause debated | base at 1.35 km heaved by 0.24 km |
| Mammatus | pouches under a base; reported 1 to 3 km across | about 0.9 km pouches, up to 0.6 km deep, base 2.3 km (smaller than reported, to be seen from below) |
| Lenticular | stands still on the crest of a wave; stacks where dry and moist layers alternate | three smooth lenses from 3.3 km |
| Billows (fluctus) | Kelvin-Helmholtz instability at a shear layer; no sizes found | a row of curled waves 1.3 km apart at 1.2 to 1.9 km, thin front to back so the curl shows |

Sizes not in a source are chosen and judged by eye.

## The coastal wave cloud

The one shape drawn from the data. All of these must hold: evening (sun between −5° and 16°, in the west), the sea within 15 km, humidity 72% or more, temperature within 7° of the dew point, wind 4.5 m/s or less, low cloud 35% or more, no rain, fog or storm, and nothing changed by hand. It stands about 7 km out in the afternoon and about 1.6 km by dusk. The reading says it is a rule, not an observation.

**Not checked against the real one.** A photograph would settle what it should look like: a bank rolling in, a lens over hills, or breaking waves (the last two are also here, as Lenticulars and Billows).

## How they are drawn

Each takes over one cloud layer: `formD()` gives its shape and everything else is shared with ordinary cloud. The march needed longer steps for them: a cloud with its base near the ground made the renderer take such short steps that it ran out before reaching 5 km, and the coastal wave was invisible from the ground.

## Sources

Search summaries only.

- [NOAA JetStream: the marine layer](https://noaa.gov/jetstream/ocean/marine-layer)
- [NWS: marine layer training page](https://weather.gov/source/zhu/ZHU_Training_Page/clouds/stratus_form_dissipate/Marine_Layer.html)
- [WMO Cloud Atlas: volutus](https://cloudatlas.wmo.int/en/clouds-species-volutus.html)
- [Met Office: arcus](https://www.metoffice.gov.uk/learning/clouds/other-clouds/arcus)
- [NWS: shelf cloud](https://forecast.weather.gov/glossary.php?word=Shelf+Cloud)
- [Met Office: asperitas](https://metoffice.gov.uk/learning/clouds/other-clouds/asperitas)
- [WMO Cloud Atlas: asperitas](https://cloudatlas.wmo.int/en/clouds-supplementary-features-asperitas.html)
- [Met Office: mammatus](https://metoffice.gov.uk/learning/clouds/other-clouds/mammatus)
- [UBC: lenticular clouds](https://www.eoas.ubc.ca/courses/atsc113/flying/met_concepts/01-met_concepts/01b-special-clouds/lenticular.html)
