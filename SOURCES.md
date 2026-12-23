# Data and acknowledgements

**Deutsche Fußball Liga (DFL)** provided the underlying official data with authorization. Touchline is an independent, AI-assisted portfolio project. Team colours, analysis and predictions are project-specific.

Manuel Bassek, Robert Rein, Hendrik Weber and Daniel Memmert (2025). [An integrated dataset of spatiotemporal and event data in elite soccer](https://doi.org/10.1038/s41597-025-04505-y). Scientific Data 12, 195.

- [Dataset on Figshare, version 1](https://doi.org/10.6084/m9.figshare.28196177.v1)
- [Authors’ repository and attribution guidance](https://github.com/spoho-datascience/idsse-data)
- [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

The dataset and adapted data retain CC BY 4.0 attribution. Preserve this credit and indicate your own changes in redistributions, including when using the exported CSV. The raw XML remains with the publisher. The included excerpts filter for eligible passes, align event tags with estimated contact frames, rotate and convert coordinates, downsample and round positions, reorganize player slots, retain selected shirt numbers and surnames, and encode short replay windows. The prediction scores, charts and visual encodings were generated for this project.

## Research context

- Fernández and Bornn, [SoccerMap](https://arxiv.org/abs/2010.10202). This motivates separating pass selection from completion and displaying spatial estimates. Touchline draws probability-weighted areas around candidate receivers. It does not implement the paper’s convolutional surface model.
- Masella et al., [Evaluating passing decision-making in professional football](https://arxiv.org/abs/2605.25696). This motivates graph-based reasoning about receivers. Touchline implements a compact single-round network with a different preprocessing and evaluation protocol. No published results are claimed as Touchline metrics.

## Type

Bundled DM Sans, DM Mono and Barlow Condensed carry their SIL Open Font License notices in dist/fonts. Those notices apply to the bundled fonts. This package makes no claim to the rights of the football clubs, league or data authors.
