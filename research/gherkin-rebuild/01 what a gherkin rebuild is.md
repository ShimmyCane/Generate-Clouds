# What is a "Gherkin rebuild"?

Asked 2026-12-24. Short answer: **I found no established process by that name.** The words point to a way of rebuilding software from examples, which is real and has several names.

## Gherkin

Gherkin is the plain-language format used by Cucumber and similar tools: `Feature`, `Rule`, `Scenario`, and steps written `Given` (the situation), `When` (what happens), `Then` (what must be true). A person can read it, and a test runner can run it once someone writes the code behind each step.

## The likely meaning

Write down what the program must do as Gherkin scenarios, then rebuild it (often with an AI agent) until the scenarios pass. It is usually called spec-driven development, or behaviour-driven development (BDD) for the older, hand-written form.

What people who do it recommend, from search results:

- The scenarios are the contract. The one building may read them but not change them; a person approves a change of behaviour.
- Writing the spec and writing the code are kept as separate jobs.
- When rebuilding something that exists, run the old and the new against the same scenarios.
- A thin spec loses behaviour: whatever is not written down can disappear.

## The other possibility (a guess)

"Gherkin" could be a mishearing of **Guerrilla**: Guerrilla Games' cloud system (Nubis) is the best-known way to draw real-time clouds, and "rebuild the clouds the Guerrilla way" would be a natural thing to suggest about unrealistic clouds. Note 03 covers it.

## What was done here

- `spec/generate-clouds.feature`: what the page does, as scenarios, including how scattered clouds should look.
- `spec/ux-guide.md`: how it should feel, and why.
- The clouds were not rebuilt from scratch. The one rule that made the shapes wrong was replaced (note 02). A rebuild can start from the feature file whenever wanted.

## Sources

Search summaries only; the pages themselves were mostly not opened.

- [From vibe coding to spec-driven development](https://testcollab.com/blog/from-vibe-coding-to-spec-driven-development)
- [arXiv 2604.17464: agents inferring Gherkin specifications](https://arxiv.org/pdf/2604.17464)
- [Writing specs for AI coding agents](https://deliberate.codes/blog/2026/writing-specs-for-ai-coding-agents/)
- [Reversa: turning existing code into executable specs](https://github.com/sandeco/reversa)
- [AssertThat: AI agents and Gherkin](https://assertthat.com/blog/ai-agents-manage-gherkin-bdd-jira)
- [An agent pipeline built on Gherkin acceptance tests](https://noqta.tn/en/blog/disciplined-agentic-engineering-uncle-bob-tdd-ai-2026)
