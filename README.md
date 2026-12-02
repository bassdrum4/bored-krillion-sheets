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
  "source": "answer-popularity",
  "prompts": [
    { "text": "Name a shoe brand", "answers": [["Zutano", "krillion"], ["Bata", "plankton"]] }
  ]
}
```

Answers are rarest-first and carry a tier derived from where the answer sits in the day's plays:
the most-played 10% are Plankton, then Too Clever, Schooler, Rare, Deep Cut, and the rarest 2% are
One in a Krillion. Tiers are an approximation: the publisher no longer publishes its own.

## Publishing

`.github/workflows/publish.yml` runs at 05:23 and 09:23 UTC, and on demand, then commits the
day's sheet. It needs no secrets.

Not affiliated with Krillion.
