# Frontend redesign

The redesign branch starts at the verified pre-redesign tag, commit `5c5361a`. The functional tag at `eb30fb8` remains available. The storefront reuses the existing catalog and editorial queries, buy redirects, votes, comments, saved finds, CMS, site settings, and authorization checks.

## Reference decisions

- The black landing uses a three-line, tilted live headline, an original white crown SVG, a photographic collage, torn paper, pink and lime stickers, a yellow ticker, and a single discovery CTA. The navigation uses a saved-finds bookmark in place of a shopping cart.
- The four-color discovery composition uses bright yellow display type framing, separate cyan, orange, and pink image panels, and a four-color collection strip. The reference products in these illustrations are promotional artwork. Prices and engagement appear only on real product cards supplied by the catalog.
- Browser specimens compared Anton, Archivo Black, Oswald, and Barlow Condensed Black against the two references. Anton was selected for the condensed hero and display lettering. The broader Archivo Black fits the multiline gift headline and editorial titles. The reference font’s exact family is unconfirmed. Anton is self-hosted as a 19 KB Latin WOFF2 under the SIL Open Font License 1.1. Archivo Black retains its existing Fontsource packaging under the same license family.
- Hero artwork has a desktop and smaller mobile WebP. The separate discovery image assets load lazily. The wordmark, editorial copy, annotations, and links are live text.
- The team arrangement accepts the owner’s three images through the existing settings. Owner photographs have not been supplied. The public page uses the space for its introduction until images are available.

## Preservation and verification

The initial hosted read-only baseline showed 17 products, five retailers, five affiliate platforms, one account, two votes, five views, and two clicks. This redesign contains no migrations or hosted data edits. Existing saved homepage designs retain their section order and settings. Gift collection blocks use an optional property in the existing settings JSON. The configured destination, color and photo can be previewed before saving.

The production retailer-notes rollout remains separate. See the [rollout record](retailer-notes-rollout.md). Production deployment, merging, and traffic changes require owner release approval. The actual Google account round trip and Meta’s rendered preview require their respective signed-in sessions. Crawler-visible metadata checks do not substitute for Meta’s rendered preview.
