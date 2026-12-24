# Generate Clouds — convo v0.25 (2026-12-24)

## Requests
1. "The scatter clouds still does not look realistic. I was told about a gherkin rebuild process do you know what it is? If so, can you do some research. Add it to a research folder."
2. "These two look real. But there are quite many that don't."
3. "Can you build a gherkin document for this webpage, as well as a user experience guide."
4. "When clouds become too wispy / below a certain threshold just drop it. I also want to get more different cloud types, rolling clouds, ominous clouds. [My town] has a wave cloud in the evenings with ocean moisture at a standstill. Compile more research and implement."
5. "The main issue is I zoom out it feels like the clouds are just repeating. And there's no atmospheric patterns. Need there to be a scale that shows weather patterns, sort of how the earth's swirls work when viewed from above. Use agents. Create lessons. Trigger merge workflow (workflow should trigger agent to rebuild the iOS app), review that with tests. Update workflow. Create lessons learned. Merge."
6. On the first Earth picture: "Yes that's what I'm looking for".

(The town's name is left out: the repository is public.)

## Built (2.1.0)
- Scattered cumulus: flat bases, domed tops, faint wisps dropped, cover matching the data.
- Seven clouds of one shape, and a coastal evening wave cloud drawn by a rule.
- Weather patterns and an "Earth" height that shows the whole planet.
- `spec/generate-clouds.feature`, `spec/ux-guide.md`, `research/gherkin-rebuild/`, `research/weather-patterns/`.
- The iOS workflow: tests, build and simulator start on every merge that changes the app; a release for each new version; tests in `ios/tests/`.
- Lessons in `lessons.md` and `research/lessons.md`.

## Choices made (to redirect if wanted)
1. "Gherkin rebuild" is not an established term that could be found; read as rebuilding from Gherkin scenarios. The clouds were fixed, not rebuilt from nothing.
2. Weather patterns are made-up from the date, shown only high up and labelled. The satellite picture takes over from space.
3. "Trigger agent to rebuild" is read as the workflow's Mac runner building the app. An AI agent in the workflow would need an API key and adds nothing to a fixed build.
4. Version 2.1.0, not 3.0.0; the workflow now releases every new version.
5. The wave cloud is a bank from the sea, the first reading of "moisture at a standstill".

## Agents
One researched large-scale cloud patterns, one rebuilt and tested the workflow, one tested the page and checked the Gherkin file.

## Not checked
A real phone or graphics card, the satellite picture, the primary research papers.
