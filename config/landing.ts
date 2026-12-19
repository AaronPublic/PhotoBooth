/**
 * Words and photo on the guest welcome screen (/e/[code]).
 * Text only: changing anything here does not affect how the booth works.
 * The child's name and the date still come from the event settings in /admin.
 */
export const LANDING = {
  /** small line above the child's name */
  eyebrow: "The Baptism of",

  /**
   * Picture of the child shown under the date. Leave "" to show a soft placeholder.
   * Tip: the GitHub repo is public, so prefer a Supabase Storage URL over a file in /public.
   */
  photoUrl: "/zob/hero.jpg",
  photoAlt: "Baby Yzobelle Alyson in a flower headband, looking at the camera",

  greeting: "Hello there!",
  message: [
    "Thank you for being here and sharing this special day with me! As you know, I haven't quite figured out the world yet, so I won't be able to remember all the wonderful moments we share today. That's why I'd love for you to help me keep these memories alive by capturing some fun snaps through this photo booth website, specially created for me by my Ninong Yaslee, Tito Aaron and Tito Aian.",
    "Don't worry, it'll only take a little of your time. Let's make some memories together! ♡",
  ],

  stepsTitle: "Please follow these steps:",
  /** **bold** works inside a step */
  steps: [
    "Tap **Start Photobooth** below.",
    "Type your name or nickname, or tap **Skip for now**.",
    "**Pick a style** for your photo, then tap **Continue**.",
    "Tap **Allow** when your phone asks to use the camera.",
    "Choose a filter, then tap the **big round button** and pose! We count to 3 before every shot.",
    "When your photo is ready, tap **Save to phone**.",
    "Want others to see it? Tap **Add to gallery**. Otherwise, only you and the family can see your photo.",
  ],
  /** shown under the steps */
  tip: "Opened this from Messenger or Facebook? Open it in Safari or Chrome so the camera works.",

  closing: "Ready? Let's start then!",

  /** shown small at the bottom of the welcome screen */
  credit: "Photos of Zob by Bubbly Studio",
} as const;

/** Zob's pictures used around the booth (files in /public/zob). Set one to "" to hide it. */
export const ZOB = {
  hello: "/zob/hello.jpg",     // "What's your name?" step
  waiting: "/zob/sleep.jpg",   // while the photo is being made
  thanks: "/zob/smile.jpg",    // "Salamat!" screen
  gallery: "/zob/blocks.jpg",  // empty gallery
  strip: ["/zob/blocks.jpg", "/zob/hero.jpg", "/zob/flowers.jpg", "/zob/smile.jpg"], // sample strip on the home page
} as const;
