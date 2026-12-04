# Lessons learned: checking hand-made rules against physics

The model draws a sky with many rules written by hand. From 0.8.4 to 0.9.1 each cycle took one rule, measured it against physics or a simulation, fixed it, looked at it, and wrote it down. What worked, and what did not.

## The loop
1. Pick one rule. 2. Write a small script outside the repo (Monte Carlo, Mie sums, a port of the shader function) and compare. 3. Fit the simplest replacement that matches: a short table or formula. 4. Render in the headless browser and look. 5. Write the numbers, the change and what was not done under `research/`, add a round to the convo file, bump the version, commit, push.

## What the measurements found
| Rule | Finding | Outcome |
|---|---|---|
| Gust field (0.8.4) | 28% too weak, too fast | fixed (amplitude, time scale) |
| Sky second-order light (0.8.5) | too bright 1.5–5× near the horizon, wrong colour | replaced by a table by sun height |
| Sunlight on rain (0.8.6) | 2× too dim near the sun, 10–30× too bright sideways, ignored cloud shade | replaced by a Mie-fitted lobe |
| Light inside clouds (0.8.8) | rule is backwards in kind | two replacements looked worse, old rule kept, note says what a fix needs |
| Single scattering in the air | within 5–8% | left alone |

## Lessons
- **Measure before trusting.** Tuned-by-eye numbers were off by a third to an order of magnitude, invisible by looking.
- **Good enough is the goal.** The page does not need to be exact: one reference run, a simple fitted rule, then stop. Dropping a long run once there was enough data saved time.
- **Looking is part of the test.** A physically better rule can make the picture worse (cloud light flattened every cloud). Look at several scene types, not one, and keep the old rule when the new one loses structure. Writing down "tried, kept the old one, here is why" is a result.
- **Your observations beat my reading of the physics.** Rare whole bows, mist bows, the sun in front, the clear-sky look of the sample: each was right and each changed the build.
- **Make the model follow its inputs.** A fixed mask or fixed number looks fake; tying a feature to the quantity it really depends on (rain on the ray, time, drop size) gave variety for free.
- **Seeds hide coupling.** Anything seeded by place or day changes when the place changes; re-check all samples.
- **Small process slips to avoid:** a shell redirect with spaces in a filename silently dropped a note (check `git status` before committing); a render timeout cut off the last frame (give batches longer timeouts); drive the page through its controls when taking timed shots; stop a long background job once the answer is clear.
- **Keep test scripts out of the repo** (they live in the session scratchpad). The notes keep the method and the numbers, not the scripts.
