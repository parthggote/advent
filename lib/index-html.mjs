export default `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#173f31" />
    <meta
      name="description"
      content="A handmade Advent calendar from Parth to Anushka, with 24 little surprises."
    />
    <title>ADVENT — A little Christmas, delivered daily</title>
    <base href="/" />
    <link rel="icon" href="assets/pin-cat-heart-header.png" type="image/png" />
    <link rel="stylesheet" href="styles.css" />
    <script src="app.js" defer></script>
  </head>
  <body>
    <div class="snowfall" aria-hidden="true"></div>
    <div class="side-crystals" aria-hidden="true">
      <div class="side-crystal-column side-crystal-left" id="side-crystal-left"></div>
      <div class="side-crystal-column side-crystal-right" id="side-crystal-right"></div>
    </div>
    <div class="page-shell">
      <aside class="page-decor" aria-label="Christmas decorations and inspiration">
        <img class="decor-header-garland" src="assets/christmas-lights.png" alt="" />
        <img class="decor-header-garland decor-header-garland-right" src="assets/christmas-lights.png" alt="" />
        <img class="decor-header-ornaments decor-header-left" src="assets/christmas-ornaments.png" alt="" />
        <img class="decor-header-ornaments decor-header-right" src="assets/christmas-ornaments.png" alt="" />
        <img class="decor-snowman" src="assets/pin-snowman.png" alt="" />
        <img class="decor-sleigh" src="assets/pin-sleigh.png" alt="" />
        <img class="decor-tree" src="assets/christmas-tree.png" alt="" />
        <img class="decor-garland" src="assets/garland.png" alt="" />
      </aside>
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Advent calendar home">
          <img class="brand-art" src="assets/pin-cat-heart-header.png" alt="A kitten making a heart shape with its paws" />
          <span>December, for you</span>
        </a>
        <div class="header-actions">
          <button class="button button-primary" id="share-button" type="button">
            Share calendar <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      <main id="top">
        <section class="intro" aria-labelledby="page-title">
          <p class="eyebrow">CHRISTMAS COUNTDOWN <span aria-hidden="true">·</span> FROM PARTH</p>
          <h1 id="page-title">For Anushka <span>(chiu mauu)</span></h1>
          <p class="intro-copy">
            Twenty-four little surprises, made just for you.
          </p>
        </section>

        <section class="calendar-section" aria-label="Interactive Advent calendar">
          <div class="prototype-stage" id="prototype-stage">
            <img
              class="prototype-art"
              src="assets/prototype-scene.svg"
              alt="A hand-drawn green Christmas calendar building with a chimney, shopfront, and twenty-four doors"
              draggable="false"
            />
            <div class="door-layout" id="door-layout" aria-label="Calendar doors">
              <img
                class="door-layout-art"
                src="assets/calendar-layout.svg"
                alt=""
                aria-hidden="true"
                draggable="false"
              />
              <div class="door-hotspots" id="door-hotspots"></div>
            </div>
          </div>
        </section>
      </main>
    </div>

    <dialog class="door-dialog" id="door-dialog" aria-labelledby="dialog-title">
      <div class="dialog-topline">
        <div>
          <p class="dialog-eyebrow" id="dialog-eyebrow">A LITTLE SURPRISE</p>
          <h2 id="dialog-title">Day 01</h2>
        </div>
        <button class="icon-button" id="dialog-close" type="button" aria-label="Close card">×</button>
      </div>
      <div class="dialog-content" id="dialog-content"></div>
    </dialog>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <audio id="calendar-audio" preload="metadata"></audio>
  </body>
</html>
`;
