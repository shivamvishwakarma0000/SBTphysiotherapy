// Shared Exercise Library Catalog (12 Categories x 4 Exercises = 48 Cards)
// Clean Image-1 style card metadata + strict exact/similar Patient Portal problem matcher.

export const EXERCISE_CATEGORIES = [
  {
    id: "01-neck-cervical",
    num: "01",
    label: "01. Neck & Cervical",
    shortTitle: "Neck & Cervical",
    keywords: ["neck", "cervical", "spondyl", "trapez", "whiplash", "stiff neck", "tech neck"],
    similarGroupId: "05-upper-back-thoracic",
    cards: [
      { title: "Neck Flexion", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/01-neck-cervical/thumb-01-neck-flexion.webp", src: "/exercises/01-neck-cervical/01-neck-flexion.webp", alt: "01 Neck Flexion physiotherapy exercise chart" },
      { title: "Neck Extension", focus: "Extension", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/01-neck-cervical/thumb-02-neck-extension.webp", src: "/exercises/01-neck-cervical/02-neck-extension.webp", alt: "02 Neck Extension physiotherapy exercise chart" },
      { title: "Neck Rotation", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/01-neck-cervical/thumb-03-neck-rotation.webp", src: "/exercises/01-neck-cervical/03-neck-rotation.webp", alt: "03 Neck Rotation physiotherapy exercise chart" },
      { title: "Neck Side Bend", focus: "Flexibility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/01-neck-cervical/thumb-04-neck-side-bend.webp", src: "/exercises/01-neck-cervical/04-neck-side-bend.webp", alt: "04 Neck Side Bend physiotherapy exercise chart" }
    ]
  },
  {
    id: "02-shoulder-rotator-cuff",
    num: "02",
    label: "02. Shoulder & Rotator Cuff",
    shortTitle: "Shoulder & Rotator Cuff",
    keywords: ["shoulder", "frozen", "rotator", "cuff", "impingement", "bursitis", "deltoid", "capsulitis"],
    similarGroupId: "05-upper-back-thoracic",
    cards: [
      { title: "Shoulder Pendulum", focus: "Mobility", level: "Gentle", dosage: "10 swings × 1–2 min", thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-01-shoulder-pendulum.webp", src: "/exercises/02-shoulder-rotator-cuff/01-shoulder-pendulum.webp", alt: "01 Shoulder Pendulum physiotherapy exercise chart" },
      { title: "Wall Climbing Exercise", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-02-wall-climbing-exercise.webp", src: "/exercises/02-shoulder-rotator-cuff/02-wall-climbing-exercise.webp", alt: "02 Wall Climbing Exercise physiotherapy chart" },
      { title: "Shoulder External Rotation", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-03-shoulder-external-rotation.webp", src: "/exercises/02-shoulder-rotator-cuff/03-shoulder-external-rotation.webp", alt: "03 Shoulder External Rotation physiotherapy exercise chart" },
      { title: "Shoulder Flexion with Band", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-04-shoulder-flexion-with-band.webp", src: "/exercises/02-shoulder-rotator-cuff/04-shoulder-flexion-with-band.webp", alt: "04 Shoulder Flexion with Band physiotherapy exercise chart" }
    ]
  },
  {
    id: "03-elbow-forearm",
    num: "03",
    label: "03. Elbow & Forearm",
    shortTitle: "Elbow & Forearm",
    keywords: ["elbow", "forearm", "tennis elbow", "golfer", "epicondyl", "bicep", "tricep", "pronation", "supination"],
    similarGroupId: "04-wrist-hand",
    cards: [
      { title: "Elbow Flexion", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/03-elbow-forearm/thumb-01-elbow-flexion.webp", src: "/exercises/03-elbow-forearm/01-elbow-flexion.webp", alt: "01 Elbow Flexion physiotherapy exercise chart" },
      { title: "Elbow Extension", focus: "Extension", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/03-elbow-forearm/thumb-02-elbow-extension.webp", src: "/exercises/03-elbow-forearm/02-elbow-extension.webp", alt: "02 Elbow Extension physiotherapy exercise chart" },
      { title: "Forearm Pronation & Supination", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/03-elbow-forearm/thumb-03-forearm-pronation-supination.webp", src: "/exercises/03-elbow-forearm/03-forearm-pronation-supination.webp", alt: "03 Forearm Pronation & Supination physiotherapy exercise chart" },
      { title: "Wrist Flexion & Extension", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/03-elbow-forearm/thumb-04-wrist-flexion-extension.webp", src: "/exercises/03-elbow-forearm/04-wrist-flexion-extension.webp", alt: "04 Wrist Flexion & Extension physiotherapy exercise chart" }
    ]
  },
  {
    id: "04-wrist-hand",
    num: "04",
    label: "04. Wrist & Hand",
    shortTitle: "Wrist & Hand",
    keywords: ["wrist", "hand", "finger", "thumb", "carpal", "tendon", "grip", "de quervain", "trigger"],
    similarGroupId: "03-elbow-forearm",
    cards: [
      { title: "Wrist Flexion & Extension", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/04-wrist-hand/thumb-01-wrist-flexion-extension.webp", src: "/exercises/04-wrist-hand/01-wrist-flexion-extension.webp", alt: "01 Wrist Flexion & Extension physiotherapy exercise chart" },
      { title: "Tendon Gliding Exercises", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 10 reps", thumbSrc: "/exercises/04-wrist-hand/thumb-02-tendon-gliding.webp", src: "/exercises/04-wrist-hand/02-tendon-gliding.webp", alt: "02 Tendon Gliding Exercises physiotherapy chart" },
      { title: "Thumb Opposition Exercise", focus: "Stability", level: "Beginner", dosage: "2 sets × 10 cycles", thumbSrc: "/exercises/04-wrist-hand/thumb-03-thumb-opposition.webp", src: "/exercises/04-wrist-hand/03-thumb-opposition.webp", alt: "03 Thumb Opposition Exercise physiotherapy chart" },
      { title: "Gentle Grip Ball Squeeze", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–12 reps", thumbSrc: "/exercises/04-wrist-hand/thumb-04-grip-ball-squeeze.webp", src: "/exercises/04-wrist-hand/04-grip-ball-squeeze.webp", alt: "04 Gentle Grip Ball Squeeze physiotherapy chart" }
    ]
  },
  {
    id: "05-upper-back-thoracic",
    num: "05",
    label: "05. Upper Back & Thoracic",
    shortTitle: "Upper Back & Thoracic",
    keywords: ["upper back", "thoracic", "rib", "posture", "kyphosis", "mid back", "hunch", "scapular"],
    similarGroupId: "06-lower-back-sciatica",
    cards: [
      { title: "Seated Thoracic Extension", focus: "Extension", level: "Beginner", dosage: "2 sets × 10 reps", thumbSrc: "/exercises/05-upper-back-thoracic/thumb-01-seated-thoracic-extension.webp", src: "/exercises/05-upper-back-thoracic/01-seated-thoracic-extension.webp", alt: "01 Seated Thoracic Extension physiotherapy exercise chart" },
      { title: "Seated Thoracic Rotation", focus: "Mobility", level: "Beginner", dosage: "2 sets × 10 reps/side", thumbSrc: "/exercises/05-upper-back-thoracic/thumb-02-seated-thoracic-rotation.webp", src: "/exercises/05-upper-back-thoracic/02-seated-thoracic-rotation.webp", alt: "02 Seated Thoracic Rotation physiotherapy exercise chart" },
      { title: "Scapular Retraction Squeeze", focus: "Stability", level: "Beginner", dosage: "2–3 sets × 12 reps", thumbSrc: "/exercises/05-upper-back-thoracic/thumb-03-scapular-retraction-squeeze.webp", src: "/exercises/05-upper-back-thoracic/03-scapular-retraction-squeeze.webp", alt: "03 Scapular Retraction Squeeze physiotherapy exercise chart" },
      { title: "Cat-Cow Thoracic Mobility", focus: "Mobility", level: "Beginner", dosage: "2 sets × 10–12 cycles", thumbSrc: "/exercises/05-upper-back-thoracic/thumb-04-cat-cow-thoracic.webp", src: "/exercises/05-upper-back-thoracic/04-cat-cow-thoracic.webp", alt: "04 Cat-Cow Thoracic Mobility physiotherapy exercise chart" }
    ]
  },
  {
    id: "06-lower-back-sciatica",
    num: "06",
    label: "06. Lower Back & Sciatica",
    shortTitle: "Lower Back & Sciatica",
    keywords: ["lower back", "back pain", "spine", "lumbar", "sciatica", "slip disc", "disc bulge", "l4", "l5", "spondylolisthesis", "traction", "decompression", "cupping"],
    similarGroupId: "07-hip-pelvis",
    cards: [
      { title: "Pelvic Tilt Exercise", focus: "Stability", level: "Gentle", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/06-lower-back-sciatica/thumb-01-pelvic-tilt.webp", src: "/exercises/06-lower-back-sciatica/01-pelvic-tilt.webp", alt: "01 Pelvic Tilt Exercise physiotherapy chart" },
      { title: "Single Knee-to-Chest Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3–5 holds", thumbSrc: "/exercises/06-lower-back-sciatica/thumb-02-knee-to-chest.webp", src: "/exercises/06-lower-back-sciatica/02-knee-to-chest.webp", alt: "02 Single Knee-to-Chest Stretch physiotherapy chart" },
      { title: "Gluteal Bridge Exercise", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–12 reps", thumbSrc: "/exercises/06-lower-back-sciatica/thumb-03-gluteal-bridge.webp", src: "/exercises/06-lower-back-sciatica/03-gluteal-bridge.webp", alt: "03 Gluteal Bridge Exercise physiotherapy chart" },
      { title: "Prone Press-Up Extension", focus: "Extension", level: "Beginner", dosage: "2 sets × 8–10 reps", thumbSrc: "/exercises/06-lower-back-sciatica/thumb-04-prone-press-up.webp", src: "/exercises/06-lower-back-sciatica/04-prone-press-up.webp", alt: "04 Prone Press-Up Extension physiotherapy chart" }
    ]
  },
  {
    id: "07-hip-pelvis",
    num: "07",
    label: "07. Hip & Pelvis",
    shortTitle: "Hip & Pelvis",
    keywords: ["hip", "pelvis", "piriformis", "sacroiliac", "si joint", "glute", "groin"],
    similarGroupId: "06-lower-back-sciatica",
    cards: [
      { title: "Side-Lying Clamshell", focus: "Stability", level: "Beginner", dosage: "2–3 sets × 12 reps/side", thumbSrc: "/exercises/07-hip-pelvis/thumb-01-clamshell-abduction.webp", src: "/exercises/07-hip-pelvis/01-clamshell-abduction.webp", alt: "01 Side-Lying Clamshell physiotherapy exercise chart" },
      { title: "Supine Hip Flexor Stretch", focus: "Flexibility", level: "Gentle", dosage: "2 sets × 3 holds/side", thumbSrc: "/exercises/07-hip-pelvis/thumb-02-hip-flexor-stretch.webp", src: "/exercises/07-hip-pelvis/02-hip-flexor-stretch.webp", alt: "02 Supine Hip Flexor Stretch physiotherapy exercise chart" },
      { title: "Standing Hip Extension", focus: "Strength", level: "Beginner", dosage: "2 sets × 12 reps/side", thumbSrc: "/exercises/07-hip-pelvis/thumb-03-standing-hip-extension.webp", src: "/exercises/07-hip-pelvis/03-standing-hip-extension.webp", alt: "03 Standing Hip Extension physiotherapy exercise chart" },
      { title: "Seated Figure-4 Piriformis Stretch", focus: "Flexibility", level: "Gentle", dosage: "2 sets × 3 holds/side", thumbSrc: "/exercises/07-hip-pelvis/thumb-04-figure4-piriformis.webp", src: "/exercises/07-hip-pelvis/04-figure4-piriformis.webp", alt: "04 Seated Figure-4 Piriformis Stretch physiotherapy chart" }
    ]
  },
  {
    id: "08-knee-acl",
    num: "08",
    label: "08. Knee & ACL",
    shortTitle: "Knee & ACL",
    keywords: ["knee", "acl", "meniscus", "osteoarthritis", "patella", "quad", "ligament", "pcl", "arthritis"],
    similarGroupId: "07-hip-pelvis",
    cards: [
      { title: "Quadriceps Setting (Quad Sets)", focus: "Strength", level: "Gentle", dosage: "2–3 sets × 12 reps", thumbSrc: "/exercises/08-knee-acl/thumb-01-quad-sets.webp", src: "/exercises/08-knee-acl/01-quad-sets.webp", alt: "01 Quadriceps Setting physiotherapy exercise chart" },
      { title: "Straight Leg Raise (SLR)", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–12 reps", thumbSrc: "/exercises/08-knee-acl/thumb-02-straight-leg-raise.webp", src: "/exercises/08-knee-acl/02-straight-leg-raise.webp", alt: "02 Straight Leg Raise physiotherapy exercise chart" },
      { title: "Heel Slides Knee Bending", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/08-knee-acl/thumb-03-heel-slides.webp", src: "/exercises/08-knee-acl/03-heel-slides.webp", alt: "03 Heel Slides Knee Bending physiotherapy exercise chart" },
      { title: "Terminal Knee Extension", focus: "Stability", level: "Intermediate", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/08-knee-acl/thumb-04-terminal-knee-extension.webp", src: "/exercises/08-knee-acl/04-terminal-knee-extension.webp", alt: "04 Terminal Knee Extension physiotherapy exercise chart" }
    ]
  },
  {
    id: "09-ankle-foot",
    num: "09",
    label: "09. Ankle & Foot",
    shortTitle: "Ankle & Foot",
    keywords: ["ankle", "foot", "heel", "plantar", "achilles", "sprain", "flat foot", "calf"],
    similarGroupId: "08-knee-acl",
    cards: [
      { title: "Ankle Pumps (Dorsi & Plantar)", focus: "Mobility", level: "Gentle", dosage: "3 sets × 15–20 reps", thumbSrc: "/exercises/09-ankle-foot/thumb-01-ankle-pumps.webp", src: "/exercises/09-ankle-foot/01-ankle-pumps.webp", alt: "01 Ankle Pumps physiotherapy exercise chart" },
      { title: "Seated Towel Scrunch", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10 curls", thumbSrc: "/exercises/09-ankle-foot/thumb-02-towel-scrunch.webp", src: "/exercises/09-ankle-foot/02-towel-scrunch.webp", alt: "02 Seated Towel Scrunch physiotherapy exercise chart" },
      { title: "Standing Calf Wall Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3 holds/side", thumbSrc: "/exercises/09-ankle-foot/thumb-03-calf-wall-stretch.webp", src: "/exercises/09-ankle-foot/03-calf-wall-stretch.webp", alt: "03 Standing Calf Wall Stretch physiotherapy exercise chart" },
      { title: "Supported Standing Heel Raises", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–15 reps", thumbSrc: "/exercises/09-ankle-foot/thumb-04-heel-raises.webp", src: "/exercises/09-ankle-foot/04-heel-raises.webp", alt: "04 Supported Standing Heel Raises physiotherapy exercise chart" }
    ]
  },
  {
    id: "10-sports-trauma",
    num: "10",
    label: "10. Sports Trauma",
    shortTitle: "Sports Trauma",
    keywords: ["sport", "trauma", "strain", "hamstring", "athletic", "muscle tear", "overload", "cramp"],
    similarGroupId: "08-knee-acl",
    cards: [
      { title: "Single-Leg Balance Hold", focus: "Stability", level: "Intermediate", dosage: "3 rounds × 20–30 sec", thumbSrc: "/exercises/10-sports-trauma/thumb-01-single-leg-balance.webp", src: "/exercises/10-sports-trauma/01-single-leg-balance.webp", alt: "01 Single-Leg Balance Hold physiotherapy exercise chart" },
      { title: "Isometric Wall Sit", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 20–30 sec", thumbSrc: "/exercises/10-sports-trauma/thumb-02-isometric-wall-sit.webp", src: "/exercises/10-sports-trauma/02-isometric-wall-sit.webp", alt: "02 Isometric Wall Sit physiotherapy exercise chart" },
      { title: "Lateral Band Step", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10 steps/side", thumbSrc: "/exercises/10-sports-trauma/thumb-03-lateral-band-step.webp", src: "/exercises/10-sports-trauma/03-lateral-band-step.webp", alt: "03 Lateral Band Step physiotherapy exercise chart" },
      { title: "Supine Hamstring Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3 holds/side", thumbSrc: "/exercises/10-sports-trauma/thumb-04-hamstring-stretch.webp", src: "/exercises/10-sports-trauma/04-hamstring-stretch.webp", alt: "04 Supine Hamstring Stretch physiotherapy exercise chart" }
    ]
  },
  {
    id: "11-paralysis-neuro",
    num: "11",
    label: "11. Paralysis & Neuro Care",
    shortTitle: "Paralysis & Neuro Care",
    keywords: ["paralysis", "neuro", "stroke", "hemiplegia", "paraplegia", "palsy", "cp", "cerebral", "bell", "nerve", "weakness", "balance", "gait"],
    similarGroupId: "12-post-surgery-recovery",
    cards: [
      { title: "Assisted Arm Elevation", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 8–10 reps", thumbSrc: "/exercises/11-paralysis-neuro/thumb-01-assisted-arm-elevation.webp", src: "/exercises/11-paralysis-neuro/01-assisted-arm-elevation.webp", alt: "01 Assisted Arm Elevation physiotherapy exercise chart" },
      { title: "Seated Weight Shifting", focus: "Stability", level: "Gentle", dosage: "2 sets × 10 slow shifts", thumbSrc: "/exercises/11-paralysis-neuro/thumb-02-seated-weight-shifting.webp", src: "/exercises/11-paralysis-neuro/02-seated-weight-shifting.webp", alt: "02 Seated Weight Shifting physiotherapy exercise chart" },
      { title: "Seated Knee March", focus: "Mobility", level: "Gentle", dosage: "2 sets × 10 lifts/side", thumbSrc: "/exercises/11-paralysis-neuro/thumb-03-seated-knee-march.webp", src: "/exercises/11-paralysis-neuro/03-seated-knee-march.webp", alt: "03 Seated Knee March physiotherapy exercise chart" },
      { title: "Supported Pelvic Bridging", focus: "Strength", level: "Gentle", dosage: "2 sets × 8–10 reps", thumbSrc: "/exercises/11-paralysis-neuro/thumb-04-supported-bridging.webp", src: "/exercises/11-paralysis-neuro/04-supported-bridging.webp", alt: "04 Supported Pelvic Bridging physiotherapy exercise chart" }
    ]
  },
  {
    id: "12-post-surgery-recovery",
    num: "12",
    label: "12. Post-Surgery Recovery",
    shortTitle: "Post-Surgery Recovery",
    keywords: ["post-op", "post op", "post surgery", "post-surgical", "surgery", "surgical", "replacement", "tkr", "thr", "fracture", "rehab"],
    similarGroupId: "08-knee-acl",
    cards: [
      { title: "Ankle Pumps & Deep Breathing", focus: "Mobility", level: "Gentle", dosage: "Every 1–2 hrs × 15–20 reps", thumbSrc: "/exercises/12-post-surgery-recovery/thumb-01-ankle-pumps-breathing.webp", src: "/exercises/12-post-surgery-recovery/01-ankle-pumps-breathing.webp", alt: "01 Ankle Pumps & Deep Breathing physiotherapy exercise chart" },
      { title: "Supported Quad Isometric", focus: "Strength", level: "Gentle", dosage: "2–3 sets × 10–12 reps", thumbSrc: "/exercises/12-post-surgery-recovery/thumb-02-supported-quad-isometric.webp", src: "/exercises/12-post-surgery-recovery/02-supported-quad-isometric.webp", alt: "02 Supported Quad Isometric physiotherapy exercise chart" },
      { title: "Bed Heel Slides", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 10 reps", thumbSrc: "/exercises/12-post-surgery-recovery/thumb-03-bed-heel-slides.webp", src: "/exercises/12-post-surgery-recovery/03-bed-heel-slides.webp", alt: "03 Bed Heel Slides physiotherapy exercise chart" },
      { title: "Supported Sit-to-Stand Practice", focus: "Strength", level: "Beginner", dosage: "2 sets × 6–8 reps", thumbSrc: "/exercises/12-post-surgery-recovery/thumb-04-sit-to-stand.webp", src: "/exercises/12-post-surgery-recovery/04-sit-to-stand.webp", alt: "04 Supported Sit-to-Stand Practice physiotherapy exercise chart" }
    ]
  }
];

const SIMILAR_ALIASES = [
  { keywords: ["stiffness", "spasm", "muscle tightness", "body ache", "postural", "desk job"], catId: "05-upper-back-thoracic" },
  { keywords: ["arm pain", "biceps", "triceps", "upper limb", "wrist strain"], catId: "03-elbow-forearm" },
  { keywords: ["joint pain", "leg pain", "walking pain", "stairs pain"], catId: "08-knee-acl" },
  { keywords: ["spinal", "slipped", "vertebral", "backache", "sciatic"], catId: "06-lower-back-sciatica" },
  { keywords: ["numbness", "tingling", "motor", "coordination", "stroke recovery"], catId: "11-paralysis-neuro" },
  { keywords: ["injury", "swelling", "sprained", "torn"], catId: "10-sports-trauma" }
];

// Matches patient's exact problem OR clinically similar problem. Returns null when NO match exists.
export function matchPatientExercises(problemText = "") {
  const txt = String(problemText || "").toLowerCase().trim();
  if (!txt) return null;

  for (const cat of EXERCISE_CATEGORIES) {
    const kw = cat.keywords.find((k) => txt.includes(k));
    if (kw) {
      const similarCat = EXERCISE_CATEGORIES.find((c) => c.id === cat.similarGroupId) || null;
      return { primaryCat: cat, similarCat, matchType: "exact", matchedKeyword: kw };
    }
  }

  for (const alias of SIMILAR_ALIASES) {
    const kw = alias.keywords.find((k) => txt.includes(k));
    if (kw) {
      const cat = EXERCISE_CATEGORIES.find((c) => c.id === alias.catId) || null;
      if (cat) {
        const similarCat = EXERCISE_CATEGORIES.find((c) => c.id === cat.similarGroupId) || null;
        return { primaryCat: cat, similarCat, matchType: "similar", matchedKeyword: kw };
      }
    }
  }

  return null;
}

export function matchExerciseCategoryForCondition(problemText = "") {
  return matchPatientExercises(problemText)?.primaryCat || null;
}
