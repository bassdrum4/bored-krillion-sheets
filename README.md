# Bored Krillion sheets

Daily answer sheets for the Krillion game on [Bored](https://bassdrum4.github.io/bored/).

The publisher retired its official reveal list after 2026-11-30. Since 2026-12-01 the only public
record of a day's answers is its answer-popularity aggregate, so this repo turns that into one
sheet per day and serves it over raw.githubusercontent.com. Nothing is derived per request.

## Files

`data/YYYY-MM-DD.json`:

```json
{
  "date": "2026-12-02",
  "generatedAt": "2026-12-02T13:24:00.000Z",
  "source": "answer-popularity-estimate",
  "scoringVersion": 2,
  "prompts": [
    { "text": "Name a shoe brand", "answers": [["Zutano", "krillion"], ["Bata", "plankton"]] }
  ]
}
```

Answers are highest-score-first. Scoring version 2 estimates familiarity from the count relative to the most common response, selects exactly one attainable 100-point gem per round, and preserves all previously published tiers when new answers arrive. The official Too Clever designation is editorial and is not inferred from counts. These are estimates, not official tiers; existing legacy days are not rescored.

## Publishing

`.github/workflows/publish.yml` runs at 05:23 and 09:23 UTC, and on demand, then commits the
day's sheet. It needs no secrets.

Not affiliated with Krillion.
