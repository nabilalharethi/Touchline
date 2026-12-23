# Touchline

**Who will receive the next pass?** Pause the action just before the kick, see the ten possible receivers, then move a defender and watch the probabilities change. Reveal the real pass to find out what happened.

[![Touchline showing the pitch, passing lanes and conditional receiver estimates for pass 222](results/pass-222.png)](results/pass-222.png)

Built for exploring player decisions with real tracking data. The interface runs entirely in the browser. The repository includes a compact training dataset, a graph neural network written in NumPy, two receiver baselines, a separate completion model and a JavaScript inference engine.

## Try it in one minute

Download and extract the project. Open **dist/index.html** in a modern browser. All 769 clips, model weights, scripts and fonts are included. No account, API key, Python installation or internet connection is needed for the demo.

1. Start on **pass 222**, with Bayern's de Ligt on the ball. The model puts Mazraoui first at 32% if the pass reaches a teammate.
2. Select **Test #7 in the lane**. Köln's Ljubicic moves about 3.65 metres across the pitch. Mazraoui falls to 3% and Gnabry becomes the most likely receiver. Try dragging a player, then undo the change.
3. Choose **Restore & reveal original**. The recorded pass went to Upamecano, the model's third choice in the original setup.
4. Open **Pass library** and filter by **Missed top three** to inspect the 67 completed passes where the ranking missed. In **Model report**, export the test predictions as CSV. Use **Export** on the board to save a PNG.

The pitch always shows the team in possession attacking to the right. The white ring marks the passer. The solid line follows the selected receiver. Dashed lines show alternatives.

## What the numbers mean

**Receiver** answers a conditional question. Given the passer, the player positions and a successful pass, which teammate receives it? The ten scores sum to 100% before rounding. A failed pass has no observed teammate receiver, so it contributes only to the completion task.

**Completion** estimates the chance that the pass reaches any teammate. This is a separate prediction for the whole situation. Choosing a particular receiver in the interface changes the highlighted lane and leaves the situation intact.

## Evaluation

All splits use whole matches. The test game was 1. FC Köln vs FC Bayern München on 27 May 2023. It supplies all 769 interactive clips. The other six matches supply training and validation examples.

| Split | Matches | Eligible attempts | Completed passes |
| --- | ---: | ---: | ---: |
| Training | 5 | 2,513 | 2,013 |
| Validation | 1 | 700 | 577 |
| Test | 1 | 769 | 646 |
| Total | 7 | 3,982 | 3,236 |

| Receiver model | First choice correct | In top three | Log loss ↓ |
| --- | ---: | ---: | ---: |
| Closest teammate | 180 / 646 (27.9%) | 436 / 646 (67.5%) | 1.8391 |
| Linear conditional logit | 386 / 646 (59.8%) | 578 / 646 (89.5%) | 1.1535 |
| Graph network | 407 / 646 (63.0%) | 579 / 646 (89.6%) | 1.1048 |

On this match, the graph network placed the correct receiver first 21 more times than the linear model. It added only one correct result in the top three. This matters for interface design. If an analyst needs a shortlist, the linear baseline is competitive. If only one route can be shown, the graph model has the better observed record here. The comparison changes both the neural scoring function and the defender messages. It cannot isolate how much each change contributed.

The separate logistic completion model achieved a **Brier score of 0.1268** on all 769 attempts. Predicting the training success rate on every attempt scored 0.1359. Lower is better for both Brier score and log loss.

See [metrics](results/metrics.json) for the filtered counts by match and [predictions](results/predictions.csv) for the original test decisions. Each event has a stable event ID. The pass number on the board is a one-based chronological index for this particular match. A blank rank or actual receiver denotes an unsuccessful pass.

## How it works

1. **Align events with tracking.** The pipeline reads 25 Hz XML tracking and open-play pass events. Within 3.2 seconds of each tag it searches for a nearby ball contact using the ball's change in motion, passer proximity, time and location. It rejects boundary hits, separation over 1.35 m and location error over 5 m. It requires both teams to have 11 tracked players at the decision point.
2. **Prepare the inputs.** Positions are rotated to a common attack direction and rounded to 0.1 m. Positions at 0.80 and 0.32 seconds before estimated contact determine the 22 player locations and short-term velocities. The passer is given. Names, shirt numbers, recorded receiver, ball flight and post-kick player positions are excluded from the model features.
3. **Score ten receivers.** Each of the 11 defenders sends a learned six-dimensional message to each candidate. The model gives more weight to defenders close to the passing lane. It pools these 110 messages by receiver, combines the results with 20 candidate features and applies a shared 24-unit hidden layer. A softmax ranks the ten teammates. Training uses hand-coded gradients, Adam, seed 42 and 45 epochs. The validation match selected epoch 14 and temperature 1.025.
4. **Compare baselines.** The distance rule ranks players by proximity and uses a validation-tuned distance scale for log loss. The linear model uses the same standardized candidate features as the neural model. A separate regularized logistic regression uses 12 features of the full situation to predict completion.
5. **Replay and edit.** Each clip stores 41 samples over 6.4 seconds at 6.25 Hz. The browser decodes the positions, evaluates the models and draws the board on Canvas. Each drag re-evaluates the models with the original velocities. Playing an edited example restores the recorded positions.

## Reproduce the results

Use Python 3.12 and Node.js 24. No npm installation is required. Run the following from the repository root, preferably in a fresh Python virtual environment.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node tests/check.cjs
python pipeline/train.py
node tests/check.cjs
python pipeline/standalone.py
```

Training reads [the compact dataset](data/decisions.json.gz) and regenerates the metrics, CSV and browser weights. The last command builds a portable Touchline.html. The tests check the match splits, numerical gradients, player reordering, the pass 222 intervention and agreement between Python and JavaScript for the top probability, completion estimate, predicted shirt and observed receiver rank across all test clips. The probability tolerance is 0.000001.

To rebuild from the original **multi-gigabyte** XML files, install curl and use these optional commands. The download script checks file sizes and publisher transfer checksums against [the manifest](data/sources.json). These steps require internet access and several GB of free space.

```sh
python pipeline/fetch.py
python pipeline/build_data.py
python pipeline/clips.py
python pipeline/train.py
python -m unittest discover -s tests -v
node tests/check.cjs
```

To serve locally over HTTP, run `python -m http.server 8000 --bind 127.0.0.1 --directory dist` and open [the local board](http://127.0.0.1:8000). The optional Dockerfile serves the same static directory with nginx.

## Limits and next experiment

- One test fixture provides limited evidence about new leagues, clubs and tactical systems. Four training matches involve Fortuna Düsseldorf. The 11-v-11 filter also leaves only 35 eligible attempts in one training match.
- Event alignment is retrospective. It looks at nearby tracking frames on both sides of the event, so the pre-kick samples are estimates. A live system would also need to locate the kick and identify the passer in real time.
- The model estimates observed choices. A high score alone tells us little about the tactical value of a pass. Moving a marker measures sensitivity to position. It cannot establish what a player would have done with that change.
- The target map smooths receiver scores around teammates. The movement arrows extrapolate velocity for 0.85 seconds. Neither view predicts a new sequence of play. Missing replay-only positions around substitutions may be interpolated.
- A useful next experiment would compare the graph network against a neural network without defender messages, repeating the evaluation with each match held out in turn. A separate user study could test whether showing the top three helps people spot errors.

## Credits

Nabil Al-Harethi · Applied AI and interactive visualization

Tracking and event data from **Deutsche Fußball Liga (DFL)** via [Bassek, Rein, Weber and Memmert (2025)](https://doi.org/10.1038/s41597-025-04505-y), [IDSSE dataset](https://doi.org/10.6084/m9.figshare.28196177.v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptations include filtering, alignment, rotation, resampling, rounding and conversion to replay clips. See [sources and acknowledgements](SOURCES.md) for the research background, attribution and font licenses.
