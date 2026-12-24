# How others draw cumulus, and what real ones measure

From search summaries. The primary papers could not be opened (this session's network blocks those sites), so treat the detail as a pointer, not as checked.

## Real-time method (Guerrilla Games, Nubis)

- A 2-D weather map says where clouds are, how much and what kind.
- A height profile per kind gives each cloud its base and top.
- Shape noise mixes Perlin with Worley (cell) noise, which gives round, cauliflower lumps.
- Finer noise erodes the edges: wispy near the base, billowy near the top.
- Coverage remaps the noise so that dense cores survive.
- Later work (Nubis cubed, 2023) moves to 3-D voxel shapes for clouds flown around closely.

This page has no 3-D or Worley noise texture, only one 2-D value-noise texture. The flat outline of note 02 takes the first two ideas; `abs(2n-1)` stands in for Worley lumps. A baked Perlin-Worley texture is the next step if the edges should get crisper.

## Light

Single scattering alone leaves clouds too dark inside. A common cheap answer sums a few "octaves" with less extinction and a rounder phase each time (Wrenninge; Hillaire 2020). The page has one such extra term.

## What fair-weather cumulus measures

- Flat bases at one height, where rising air reaches saturation (the lifting condensation level).
- In one summertime study, cover about 10% and many clouds only a few hundred metres across; textbooks say about 1 km.
- Sizes are far from equal: many small, few large.
- Reported height-to-width ratios disagree, from about 0.5 to 2.

## Sources

- [Nubis, SIGGRAPH 2017 (Schneider)](https://advances.realtimerendering.com/s2017/index.html)
- [The real-time volumetric cloudscapes of Horizon Zero Dawn (2015)](https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf)
- [Nubis cubed (Guerrilla)](https://www.guerrilla-games.com/read/nubis-cubed)
- [Physically based sky and clouds (Hillaire, 2020)](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)
- [Why clouds have flat bottoms](https://wxguys.ssec.wisc.edu/2025/01/07/flat-bottom-clouds)
- [Summertime fair-weather cumulus at the ARM Southern Great Plains site](https://www.researchgate.net/publication/261913501_Multiyear_Summertime_Observations_of_Daytime_Fair-Weather_Cumuli_at_the_ARM_Southern_Great_Plains_Facility)
