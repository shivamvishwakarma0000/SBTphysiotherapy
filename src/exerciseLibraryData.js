// Shared Exercise Library Catalog (12 Categories x 4 Exercises = 48 Cards + 12 Overview Sheets)
// Matches the 12 clinic condition groups and Patient Portal auto-prescription matching.

export const EXERCISE_CATEGORIES = [
  {
    id: "01-neck-cervical",
    num: "01",
    label: "01. Neck & Cervical",
    shortTitle: "Neck & Cervical",
    keywords: ["neck", "cervical", "spondyl", "trapez", "whiplash", "stiff neck", "headache"],
    overview: "/exercises/01-neck-cervical/overview-2x2.webp",
    cards: [
      { title: "Neck Flexion", src: "/exercises/01-neck-cervical/01-neck-flexion.webp", alt: "01 Neck Flexion physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Neck Extension", src: "/exercises/01-neck-cervical/02-neck-extension.webp", alt: "02 Neck Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Neck Rotation", src: "/exercises/01-neck-cervical/03-neck-rotation.webp", alt: "03 Neck Rotation physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Neck Side Bend", src: "/exercises/01-neck-cervical/04-neck-side-bend.webp", alt: "04 Neck Side Bend physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "02-shoulder-rotator-cuff",
    num: "02",
    label: "02. Shoulder & Rotator Cuff",
    shortTitle: "Shoulder & Rotator Cuff",
    keywords: ["shoulder", "frozen", "rotator", "cuff", "impingement", "bursitis", "deltoid", "scapula", "capsulitis"],
    overview: "/exercises/02-shoulder-rotator-cuff/overview-2x2.webp",
    cards: [
      { title: "Shoulder Pendulum", src: "/exercises/02-shoulder-rotator-cuff/01-shoulder-pendulum.webp", alt: "01 Shoulder Pendulum physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Wall Climbing Exercise", src: "/exercises/02-shoulder-rotator-cuff/02-wall-climbing-exercise.webp", alt: "02 Wall Climbing Exercise physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Shoulder External Rotation", src: "/exercises/02-shoulder-rotator-cuff/03-shoulder-external-rotation.webp", alt: "03 Shoulder External Rotation physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Shoulder Flexion with Band", src: "/exercises/02-shoulder-rotator-cuff/04-shoulder-flexion-with-band.webp", alt: "04 Shoulder Flexion with Band physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "03-elbow-forearm",
    num: "03",
    label: "03. Elbow & Forearm",
    shortTitle: "Elbow & Forearm",
    keywords: ["elbow", "forearm", "tennis", "golfer", "epicondyl", "pronation", "supination"],
    overview: "/exercises/03-elbow-forearm/overview-2x2.webp",
    cards: [
      { title: "Elbow Flexion & Extension", src: "/exercises/03-elbow-forearm/01-elbow-flexion-extension.webp", alt: "01 Elbow Flexion & Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Forearm Pronation & Supination", src: "/exercises/03-elbow-forearm/02-forearm-pronation-supination.webp", alt: "02 Forearm Pronation & Supination physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Wrist Extensor Stretch", src: "/exercises/03-elbow-forearm/03-wrist-extensor-stretch.webp", alt: "03 Wrist Extensor Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Isometric Forearm Squeeze", src: "/exercises/03-elbow-forearm/04-isometric-forearm-squeeze.webp", alt: "04 Isometric Forearm Squeeze physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "04-wrist-hand",
    num: "04",
    label: "04. Wrist & Hand",
    shortTitle: "Wrist & Hand",
    keywords: ["wrist", "hand", "finger", "thumb", "carpal", "tendon", "grip", "de quervain", "trigger"],
    overview: "/exercises/04-wrist-hand/overview-2x2.webp",
    cards: [
      { title: "Wrist Flexion & Extension", src: "/exercises/04-wrist-hand/01-wrist-flexion-extension.webp", alt: "01 Wrist Flexion & Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Tendon Gliding Exercises", src: "/exercises/04-wrist-hand/02-tendon-gliding.webp", alt: "02 Tendon Gliding Exercises physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Thumb Opposition Exercise", src: "/exercises/04-wrist-hand/03-thumb-opposition.webp", alt: "03 Thumb Opposition Exercise physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Gentle Grip Ball Squeeze", src: "/exercises/04-wrist-hand/04-grip-ball-squeeze.webp", alt: "04 Gentle Grip Ball Squeeze physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "05-upper-back-thoracic",
    num: "05",
    label: "05. Upper Back & Thoracic",
    shortTitle: "Upper Back & Thoracic",
    keywords: ["upper back", "thoracic", "rib", "posture", "kyphosis", "mid back", "hunch", "scapular"],
    overview: "/exercises/05-upper-back-thoracic/overview-2x2.webp",
    cards: [
      { title: "Seated Thoracic Extension", src: "/exercises/05-upper-back-thoracic/01-seated-thoracic-extension.webp", alt: "01 Seated Thoracic Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Seated Thoracic Rotation", src: "/exercises/05-upper-back-thoracic/02-seated-thoracic-rotation.webp", alt: "02 Seated Thoracic Rotation physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Scapular Retraction Squeeze", src: "/exercises/05-upper-back-thoracic/03-scapular-retraction-squeeze.webp", alt: "03 Scapular Retraction Squeeze physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Cat-Cow Thoracic Mobility", src: "/exercises/05-upper-back-thoracic/04-cat-cow-thoracic.webp", alt: "04 Cat-Cow Thoracic Mobility physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "06-lower-back-sciatica",
    num: "06",
    label: "06. Lower Back & Sciatica",
    shortTitle: "Lower Back & Sciatica",
    keywords: ["lower back", "back pain", "spine", "lumbar", "sciatica", "slip disc", "disc bulge", "l4", "l5", "spondylolisthesis", "traction", "decompression", "cupping"],
    overview: "/exercises/06-lower-back-sciatica/overview-2x2.webp",
    cards: [
      { title: "Pelvic Tilt Exercise", src: "/exercises/06-lower-back-sciatica/01-pelvic-tilt.webp", alt: "01 Pelvic Tilt Exercise physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Single Knee-to-Chest Stretch", src: "/exercises/06-lower-back-sciatica/02-knee-to-chest.webp", alt: "02 Single Knee-to-Chest Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Gluteal Bridge Exercise", src: "/exercises/06-lower-back-sciatica/03-gluteal-bridge.webp", alt: "03 Gluteal Bridge Exercise physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Prone Press-Up Extension", src: "/exercises/06-lower-back-sciatica/04-prone-press-up.webp", alt: "04 Prone Press-Up Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "07-hip-pelvis",
    num: "07",
    label: "07. Hip & Pelvis",
    shortTitle: "Hip & Pelvis",
    keywords: ["hip", "pelvis", "piriformis", "sacroiliac", "si joint", "glute", "groin", "gait"],
    overview: "/exercises/07-hip-pelvis/overview-2x2.webp",
    cards: [
      { title: "Side-Lying Clamshell", src: "/exercises/07-hip-pelvis/01-clamshell-abduction.webp", alt: "01 Side-Lying Clamshell physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supine Hip Flexor Stretch", src: "/exercises/07-hip-pelvis/02-hip-flexor-stretch.webp", alt: "02 Supine Hip Flexor Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Standing Hip Extension", src: "/exercises/07-hip-pelvis/03-standing-hip-extension.webp", alt: "03 Standing Hip Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Seated Figure-4 Piriformis Stretch", src: "/exercises/07-hip-pelvis/04-figure4-piriformis.webp", alt: "04 Seated Figure-4 Piriformis Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "08-knee-acl",
    num: "08",
    label: "08. Knee & ACL",
    shortTitle: "Knee & ACL",
    keywords: ["knee", "acl", "meniscus", "osteoarthritis", "patella", "quad", "ligament", "pcl", "arthritis"],
    overview: "/exercises/08-knee-acl/overview-2x2.webp",
    cards: [
      { title: "Quadriceps Setting (Quad Sets)", src: "/exercises/08-knee-acl/01-quad-sets.webp", alt: "01 Quadriceps Setting physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Straight Leg Raise (SLR)", src: "/exercises/08-knee-acl/02-straight-leg-raise.webp", alt: "02 Straight Leg Raise physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Heel Slides Knee Bending", src: "/exercises/08-knee-acl/03-heel-slides.webp", alt: "03 Heel Slides Knee Bending physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Terminal Knee Extension", src: "/exercises/08-knee-acl/04-terminal-knee-extension.webp", alt: "04 Terminal Knee Extension physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "09-ankle-foot",
    num: "09",
    label: "09. Ankle & Foot",
    shortTitle: "Ankle & Foot",
    keywords: ["ankle", "foot", "heel", "plantar", "achilles", "sprain", "flat foot", "calf"],
    overview: "/exercises/09-ankle-foot/overview-2x2.webp",
    cards: [
      { title: "Ankle Pumps (Dorsi & Plantar)", src: "/exercises/09-ankle-foot/01-ankle-pumps.webp", alt: "01 Ankle Pumps physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Seated Towel Scrunch", src: "/exercises/09-ankle-foot/02-towel-scrunch.webp", alt: "02 Seated Towel Scrunch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Standing Calf Wall Stretch", src: "/exercises/09-ankle-foot/03-calf-wall-stretch.webp", alt: "03 Standing Calf Wall Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supported Standing Heel Raises", src: "/exercises/09-ankle-foot/04-heel-raises.webp", alt: "04 Supported Standing Heel Raises physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "10-sports-trauma",
    num: "10",
    label: "10. Sports Trauma",
    shortTitle: "Sports Trauma",
    keywords: ["sport", "trauma", "strain", "hamstring", "athletic", "muscle tear", "overload", "performance"],
    overview: "/exercises/10-sports-trauma/overview-2x2.webp",
    cards: [
      { title: "Single-Leg Balance Hold", src: "/exercises/10-sports-trauma/01-single-leg-balance.webp", alt: "01 Single-Leg Balance Hold physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Isometric Wall Sit", src: "/exercises/10-sports-trauma/02-isometric-wall-sit.webp", alt: "02 Isometric Wall Sit physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Lateral Band Step", src: "/exercises/10-sports-trauma/03-lateral-band-step.webp", alt: "03 Lateral Band Step physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supine Hamstring Stretch", src: "/exercises/10-sports-trauma/04-hamstring-stretch.webp", alt: "04 Supine Hamstring Stretch physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "11-paralysis-neuro",
    num: "11",
    label: "11. Paralysis & Neuro Care",
    shortTitle: "Paralysis & Neuro Care",
    keywords: ["paralysis", "neuro", "stroke", "hemiplegia", "palsy", "cp", "cerebral", "bell", "nerve", "weakness", "balance", "gait"],
    overview: "/exercises/11-paralysis-neuro/overview-2x2.webp",
    cards: [
      { title: "Assisted Arm Elevation", src: "/exercises/11-paralysis-neuro/01-assisted-arm-elevation.webp", alt: "01 Assisted Arm Elevation physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Seated Weight Shifting", src: "/exercises/11-paralysis-neuro/02-seated-weight-shifting.webp", alt: "02 Seated Weight Shifting physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Seated Knee March", src: "/exercises/11-paralysis-neuro/03-seated-knee-march.webp", alt: "03 Seated Knee March physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supported Pelvic Bridging", src: "/exercises/11-paralysis-neuro/04-supported-bridging.webp", alt: "04 Supported Pelvic Bridging physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  },
  {
    id: "12-post-surgery-recovery",
    num: "12",
    label: "12. Post-Surgery Recovery",
    shortTitle: "Post-Surgery Recovery",
    keywords: ["post-op", "post op", "post surgery", "post-surgical", "surgery", "surgical", "replacement", "tkr", "thr", "fracture", "rehab"],
    overview: "/exercises/12-post-surgery-recovery/overview-2x2.webp",
    cards: [
      { title: "Ankle Pumps & Deep Breathing", src: "/exercises/12-post-surgery-recovery/01-ankle-pumps-breathing.webp", alt: "01 Ankle Pumps & Deep Breathing physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supported Quad Isometric", src: "/exercises/12-post-surgery-recovery/02-supported-quad-isometric.webp", alt: "02 Supported Quad Isometric physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Bed Heel Slides", src: "/exercises/12-post-surgery-recovery/03-bed-heel-slides.webp", alt: "03 Bed Heel Slides physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" },
      { title: "Supported Sit-to-Stand Practice", src: "/exercises/12-post-surgery-recovery/04-sit-to-stand.webp", alt: "04 Supported Sit-to-Stand Practice physiotherapy exercise chart with start position, movement arrow, instructions, sets, reps, hold duration, benefits, and precautions" }
    ]
  }
];

export function matchExerciseCategoryForCondition(problemText = "") {
  const txt = String(problemText || "").toLowerCase().trim();
  if (!txt) return EXERCISE_CATEGORIES[5]; // Safe gentle Lower Back / Core fallback if unspecified
  for (const cat of EXERCISE_CATEGORIES) {
    if (cat.keywords.some((kw) => txt.includes(kw))) {
      return cat;
    }
  }
  return EXERCISE_CATEGORIES[0];
}
