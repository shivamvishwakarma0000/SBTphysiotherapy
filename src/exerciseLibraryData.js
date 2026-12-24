// Shared Exercise Library Catalog (12 Categories x 4 Exercises = 48 Cards)
// Structured for categorized sections, concise guided session cards, and strict Patient Portal matching.

export const EXERCISE_CATEGORIES = [
  {
    id: "01-neck-cervical",
    num: "01",
    label: "01. Neck & Cervical",
    shortTitle: "Neck & Cervical",
    keywords: ["neck", "cervical", "spondyl", "trapez", "whiplash", "stiff neck", "tech neck"],
    similarGroupId: "05-upper-back-thoracic",
    cards: [
      {
        title: "Neck Flexion", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Gently tuck chin toward chest and hold 5 seconds.",
        shortBenefit: "Eases neck stiffness", shortCaution: "Avoid sudden jerks",
        thumbSrc: "/exercises/01-neck-cervical/thumb-01-neck-flexion.webp", src: "/exercises/01-neck-cervical/01-neck-flexion.webp", alt: "01 Neck Flexion physiotherapy exercise chart"
      },
      {
        title: "Neck Extension", focus: "Extension", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Slowly tilt head upward toward ceiling, then return smoothly.",
        shortBenefit: "Restores upward neck mobility", shortCaution: "Do not overextend",
        thumbSrc: "/exercises/01-neck-cervical/thumb-02-neck-extension.webp", src: "/exercises/01-neck-cervical/02-neck-extension.webp", alt: "02 Neck Extension physiotherapy exercise chart"
      },
      {
        title: "Neck Rotation", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Turn head slowly right and left while keeping shoulders down.",
        shortBenefit: "Relieves turning stiffness", shortCaution: "Stop if dizziness occurs",
        thumbSrc: "/exercises/01-neck-cervical/thumb-03-neck-rotation.webp", src: "/exercises/01-neck-cervical/03-neck-rotation.webp", alt: "03 Neck Rotation physiotherapy exercise chart"
      },
      {
        title: "Neck Side Bend", focus: "Flexibility", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Tilt ear gently toward shoulder without raising shoulders.",
        shortBenefit: "Relaxes tight side neck", shortCaution: "Never pull forcefully",
        thumbSrc: "/exercises/01-neck-cervical/thumb-04-neck-side-bend.webp", src: "/exercises/01-neck-cervical/04-neck-side-bend.webp", alt: "04 Neck Side Bend physiotherapy exercise chart"
      }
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
      {
        title: "Shoulder Pendulum", focus: "Mobility", level: "Gentle", dosage: "10 swings × 1–2 min",
        shortTip: "Lean on a table and let relaxed arm swing in small circles.",
        shortBenefit: "Decompresses stiff shoulder", shortCaution: "Avoid forced pain",
        thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-01-shoulder-pendulum.webp", src: "/exercises/02-shoulder-rotator-cuff/01-shoulder-pendulum.webp", alt: "01 Shoulder Pendulum physiotherapy exercise chart"
      },
      {
        title: "Wall Climbing Exercise", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Walk fingers gently up the wall as high as comfortable.",
        shortBenefit: "Increases overhead reach", shortCaution: "Do not shrug shoulder",
        thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-02-wall-climbing-exercise.webp", src: "/exercises/02-shoulder-rotator-cuff/02-wall-climbing-exercise.webp", alt: "02 Wall Climbing Exercise physiotherapy chart"
      },
      {
        title: "Shoulder External Rotation", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Keep elbow tucked at 90° and rotate forearm outward smoothly.",
        shortBenefit: "Strengthens rotator cuff", shortCaution: "Use light band tension",
        thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-03-shoulder-external-rotation.webp", src: "/exercises/02-shoulder-rotator-cuff/03-shoulder-external-rotation.webp", alt: "03 Shoulder External Rotation physiotherapy exercise chart"
      },
      {
        title: "Shoulder Flexion with Band", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Hold band and raise straight arms forward to shoulder height.",
        shortBenefit: "Builds front shoulder stability", shortCaution: "Avoid arching lower back",
        thumbSrc: "/exercises/02-shoulder-rotator-cuff/thumb-04-shoulder-flexion-with-band.webp", src: "/exercises/02-shoulder-rotator-cuff/04-shoulder-flexion-with-band.webp", alt: "04 Shoulder Flexion with Band physiotherapy exercise chart"
      }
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
      {
        title: "Elbow Flexion", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Curl hand upward toward shoulder keeping upper arm steady.",
        shortBenefit: "Strengthens biceps smoothly", shortCaution: "Do not swing shoulder",
        thumbSrc: "/exercises/03-elbow-forearm/thumb-01-elbow-flexion.webp", src: "/exercises/03-elbow-forearm/01-elbow-flexion.webp", alt: "01 Elbow Flexion physiotherapy exercise chart"
      },
      {
        title: "Elbow Extension", focus: "Extension", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Slowly straighten arm downward without snapping the joint.",
        shortBenefit: "Restores straight elbow motion", shortCaution: "Never hyperextend joint",
        thumbSrc: "/exercises/03-elbow-forearm/thumb-02-elbow-extension.webp", src: "/exercises/03-elbow-forearm/02-elbow-extension.webp", alt: "02 Elbow Extension physiotherapy exercise chart"
      },
      {
        title: "Forearm Pronation & Supination", focus: "Mobility", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Tuck elbow at 90° and rotate palm slowly up and down.",
        shortBenefit: "Restores smooth wrist rotation", shortCaution: "Avoid painful forcing",
        thumbSrc: "/exercises/03-elbow-forearm/thumb-03-forearm-pronation-supination.webp", src: "/exercises/03-elbow-forearm/03-forearm-pronation-supination.webp", alt: "03 Forearm Pronation & Supination physiotherapy exercise chart"
      },
      {
        title: "Wrist Flexion & Extension", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Bend wrist upward and downward slowly in a pain-free arc.",
        shortBenefit: "Strengthens forearm tendons", shortCaution: "Keep shoulder relaxed",
        thumbSrc: "/exercises/03-elbow-forearm/thumb-04-wrist-flexion-extension.webp", src: "/exercises/03-elbow-forearm/04-wrist-flexion-extension.webp", alt: "04 Wrist Flexion & Extension physiotherapy exercise chart"
      }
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
      {
        title: "Wrist Flexion", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Palm up, slowly curl light weight upward and lower slowly.",
        shortBenefit: "Strengthens wrist flexors", shortCaution: "Avoid heavy strain",
        thumbSrc: "/exercises/04-wrist-hand/thumb-01-wrist-flexion.webp", src: "/exercises/04-wrist-hand/01-wrist-flexion.webp", alt: "01 Wrist Flexion physiotherapy exercise chart"
      },
      {
        title: "Wrist Extension", focus: "Extension", level: "Beginner", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Palm down, gently lift hand upward and control downward return.",
        shortBenefit: "Builds extensor endurance", shortCaution: "Avoid tendon overuse",
        thumbSrc: "/exercises/04-wrist-hand/thumb-02-wrist-extension.webp", src: "/exercises/04-wrist-hand/02-wrist-extension.webp", alt: "02 Wrist Extension physiotherapy exercise chart"
      },
      {
        title: "Hand Grip Squeeze", focus: "Strength", level: "Gentle", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Squeeze a soft stress ball for 3–5 seconds, then release fully.",
        shortBenefit: "Boosts functional grip power", shortCaution: "Avoid excessive force",
        thumbSrc: "/exercises/04-wrist-hand/thumb-03-hand-grip-squeeze.webp", src: "/exercises/04-wrist-hand/03-hand-grip-squeeze.webp", alt: "03 Hand Grip Squeeze physiotherapy exercise chart"
      },
      {
        title: "Finger Spread", focus: "Flexibility", level: "Gentle", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Spread all fingers and thumb as wide apart as comfortable.",
        shortBenefit: "Improves finger flexibility", shortCaution: "Move gently without pain",
        thumbSrc: "/exercises/04-wrist-hand/thumb-04-finger-spread.webp", src: "/exercises/04-wrist-hand/04-finger-spread.webp", alt: "04 Finger Spread physiotherapy exercise chart"
      }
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
      {
        title: "Seated Thoracic Extension", focus: "Extension", level: "Beginner", dosage: "2 sets × 10 reps",
        shortTip: "Sit tall, clasp hands behind head, gently arch upper back.",
        shortBenefit: "Opens slouched upper back", shortCaution: "Keep neck neutral",
        thumbSrc: "/exercises/05-upper-back-thoracic/thumb-01-seated-thoracic-extension.webp", src: "/exercises/05-upper-back-thoracic/01-seated-thoracic-extension.webp", alt: "01 Seated Thoracic Extension physiotherapy exercise chart"
      },
      {
        title: "Seated Thoracic Rotation", focus: "Mobility", level: "Beginner", dosage: "2 sets × 10 reps/side",
        shortTip: "Cross arms over chest and rotate upper torso smoothly left/right.",
        shortBenefit: "Relieves mid-spine stiffness", shortCaution: "Keep hips steady on chair",
        thumbSrc: "/exercises/05-upper-back-thoracic/thumb-02-seated-thoracic-rotation.webp", src: "/exercises/05-upper-back-thoracic/02-seated-thoracic-rotation.webp", alt: "02 Seated Thoracic Rotation physiotherapy exercise chart"
      },
      {
        title: "Scapular Retraction Squeeze", focus: "Stability", level: "Beginner", dosage: "2–3 sets × 12 reps",
        shortTip: "Gently pinch shoulder blades down and back together for 5 sec.",
        shortBenefit: "Fixes desk posture alignment", shortCaution: "Do not shrug neck up",
        thumbSrc: "/exercises/05-upper-back-thoracic/thumb-03-scapular-retraction-squeeze.webp", src: "/exercises/05-upper-back-thoracic/03-scapular-retraction-squeeze.webp", alt: "03 Scapular Retraction Squeeze physiotherapy exercise chart"
      },
      {
        title: "Cat-Cow Thoracic Mobility", focus: "Mobility", level: "Beginner", dosage: "2 sets × 10–12 cycles",
        shortTip: "On all fours, gently round upper back then softly dip chest.",
        shortBenefit: "Restores smooth spine glide", shortCaution: "Move slowly with breath",
        thumbSrc: "/exercises/05-upper-back-thoracic/thumb-04-cat-cow-thoracic.webp", src: "/exercises/05-upper-back-thoracic/04-cat-cow-thoracic.webp", alt: "04 Cat-Cow Thoracic Mobility physiotherapy exercise chart"
      }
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
      {
        title: "Pelvic Tilt Exercise", focus: "Stability", level: "Gentle", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Lie knees bent, tighten tummy gently to press lower back flat.",
        shortBenefit: "Relieves lumbar compression", shortCaution: "Breathe steadily throughout",
        thumbSrc: "/exercises/06-lower-back-sciatica/thumb-01-pelvic-tilt.webp", src: "/exercises/06-lower-back-sciatica/01-pelvic-tilt.webp", alt: "01 Pelvic Tilt Exercise physiotherapy exercise chart"
      },
      {
        title: "Single Knee-to-Chest Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3–5 holds",
        shortTip: "Gently draw one knee toward chest holding behind the thigh.",
        shortBenefit: "Eases lower back tightness", shortCaution: "Stop if leg pain radiates",
        thumbSrc: "/exercises/06-lower-back-sciatica/thumb-02-knee-to-chest.webp", src: "/exercises/06-lower-back-sciatica/02-knee-to-chest.webp", alt: "02 Single Knee-to-Chest Stretch physiotherapy exercise chart"
      },
      {
        title: "Gluteal Bridge Exercise", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–12 reps",
        shortTip: "Press heels into mat to lift hips level with knees, hold 3 sec.",
        shortBenefit: "Strengthens glutes & core", shortCaution: "Avoid over-arching spine",
        thumbSrc: "/exercises/06-lower-back-sciatica/thumb-03-gluteal-bridge.webp", src: "/exercises/06-lower-back-sciatica/03-gluteal-bridge.webp", alt: "03 Gluteal Bridge Exercise physiotherapy exercise chart"
      },
      {
        title: "Prone Press-Up Extension", focus: "Extension", level: "Beginner", dosage: "2 sets × 8–10 reps",
        shortTip: "Lie face down, press hands gently to lift chest keeping hips down.",
        shortBenefit: "Centralizes sciatic relief", shortCaution: "Stop if tingling increases",
        thumbSrc: "/exercises/06-lower-back-sciatica/thumb-04-prone-press-up.webp", src: "/exercises/06-lower-back-sciatica/04-prone-press-up.webp", alt: "04 Prone Press-Up Extension physiotherapy exercise chart"
      }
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
      {
        title: "Side-Lying Clamshell", focus: "Stability", level: "Beginner", dosage: "2–3 sets × 12 reps/side",
        shortTip: "Lie on side knees bent, lift top knee while keeping heels touching.",
        shortBenefit: "Strengthens outer hip stability", shortCaution: "Do not roll pelvis back",
        thumbSrc: "/exercises/07-hip-pelvis/thumb-01-clamshell-abduction.webp", src: "/exercises/07-hip-pelvis/01-clamshell-abduction.webp", alt: "01 Side-Lying Clamshell physiotherapy exercise chart"
      },
      {
        title: "Supine Hip Flexor Stretch", focus: "Flexibility", level: "Gentle", dosage: "2 sets × 3 holds/side",
        shortTip: "Hold one knee to chest while letting opposite leg lengthen flat.",
        shortBenefit: "Releases tight front hip", shortCaution: "Keep stretch mild only",
        thumbSrc: "/exercises/07-hip-pelvis/thumb-02-hip-flexor-stretch.webp", src: "/exercises/07-hip-pelvis/02-hip-flexor-stretch.webp", alt: "02 Supine Hip Flexor Stretch physiotherapy exercise chart"
      },
      {
        title: "Standing Hip Extension", focus: "Strength", level: "Beginner", dosage: "2 sets × 12 reps/side",
        shortTip: "Hold chair, squeeze glute to extend straight leg smoothly behind.",
        shortBenefit: "Improves walking push-off", shortCaution: "Avoid leaning torso forward",
        thumbSrc: "/exercises/07-hip-pelvis/thumb-03-standing-hip-extension.webp", src: "/exercises/07-hip-pelvis/03-standing-hip-extension.webp", alt: "03 Standing Hip Extension physiotherapy exercise chart"
      },
      {
        title: "Seated Figure-4 Piriformis Stretch", focus: "Flexibility", level: "Gentle", dosage: "2 sets × 3 holds/side",
        shortTip: "Cross ankle onto opposite knee and hinge gently forward upright.",
        shortBenefit: "Eases deep glute stiffness", shortCaution: "Skip if severe hip pinching",
        thumbSrc: "/exercises/07-hip-pelvis/thumb-04-figure4-piriformis.webp", src: "/exercises/07-hip-pelvis/04-figure4-piriformis.webp", alt: "04 Seated Figure-4 Piriformis Stretch physiotherapy exercise chart"
      }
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
      {
        title: "Quadriceps Setting (Quad Sets)", focus: "Strength", level: "Gentle", dosage: "2–3 sets × 12 reps",
        shortTip: "Place small rolled towel under knee and press straight down 5 sec.",
        shortBenefit: "Activates thigh stability safely", shortCaution: "Relax hips while tightening",
        thumbSrc: "/exercises/08-knee-acl/thumb-01-quad-sets.webp", src: "/exercises/08-knee-acl/01-quad-sets.webp", alt: "01 Quadriceps Setting physiotherapy exercise chart"
      },
      {
        title: "Straight Leg Raise (SLR)", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10–12 reps",
        shortTip: "Lock knee straight and lift leg 12 inches up slowly, lower cleanly.",
        shortBenefit: "Protects knee during strength", shortCaution: "Bend opposite leg for support",
        thumbSrc: "/exercises/08-knee-acl/thumb-02-straight-leg-raise.webp", src: "/exercises/08-knee-acl/02-straight-leg-raise.webp", alt: "02 Straight Leg Raise physiotherapy exercise chart"
      },
      {
        title: "Heel Slides Knee Bending", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Slide heel comfortably toward hips to bend knee smoothly.",
        shortBenefit: "Restores smooth knee bend", shortCaution: "Never force sharp joint pain",
        thumbSrc: "/exercises/08-knee-acl/thumb-03-heel-slides.webp", src: "/exercises/08-knee-acl/03-heel-slides.webp", alt: "03 Heel Slides Knee Bending physiotherapy exercise chart"
      },
      {
        title: "Terminal Knee Extension", focus: "Stability", level: "Intermediate", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Seated, straighten lower leg cleanly and hold straight 3 seconds.",
        shortBenefit: "Strengthens inner thigh VMO", shortCaution: "Move slowly without swinging",
        thumbSrc: "/exercises/08-knee-acl/thumb-04-terminal-knee-extension.webp", src: "/exercises/08-knee-acl/04-terminal-knee-extension.webp", alt: "04 Terminal Knee Extension physiotherapy exercise chart"
      }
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
      {
        title: "Ankle Pumps (Dorsi & Plantar)", focus: "Mobility", level: "Gentle", dosage: "3 sets × 15–20 reps",
        shortTip: "Pull toes up toward shin, then press foot down smoothly.",
        shortBenefit: "Boosts circulation & mobility", shortCaution: "Move within comfort arc",
        thumbSrc: "/exercises/09-ankle-foot/thumb-01-ankle-pumps.webp", src: "/exercises/09-ankle-foot/01-ankle-pumps.webp", alt: "01 Ankle Pumps physiotherapy exercise chart"
      },
      {
        title: "Seated Towel Scrunch", focus: "Strength", level: "Beginner", dosage: "2–3 sets × 10 curls",
        shortTip: "Rest bare foot on towel and curl toes to scrunch towel inward.",
        shortBenefit: "Strengthens foot arch & plantar", shortCaution: "Stop if foot cramps start",
        thumbSrc: "/exercises/09-ankle-foot/thumb-02-towel-scrunch.webp", src: "/exercises/09-ankle-foot/02-towel-scrunch.webp", alt: "02 Seated Towel Scrunch physiotherapy exercise chart"
      },
      {
        title: "Standing Calf Wall Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3 holds/side",
        shortTip: "Hands on wall, step back leg straight keeping heel flat on floor.",
        shortBenefit: "Eases calf & Achilles tension", shortCaution: "Keep back heel grounded",
        thumbSrc: "/exercises/09-ankle-foot/thumb-03-calf-wall-stretch.webp", src: "/exercises/09-ankle-foot/03-calf-wall-stretch.webp", alt: "03 Standing Calf Wall Stretch physiotherapy exercise chart"
      },
      {
        title: "Supported Standing Heel Raises", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10–15 reps",
        shortTip: "Hold chair, lift evenly onto balls of feet and lower slowly.",
        shortBenefit: "Builds ankle balance & calves", shortCaution: "Use support for balance",
        thumbSrc: "/exercises/09-ankle-foot/thumb-04-heel-raises.webp", src: "/exercises/09-ankle-foot/04-heel-raises.webp", alt: "04 Supported Standing Heel Raises physiotherapy exercise chart"
      }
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
      {
        title: "Single-Leg Balance Hold", focus: "Stability", level: "Intermediate", dosage: "3 rounds × 20–30 sec",
        shortTip: "Stand near wall and balance steadily on one lightly softened knee.",
        shortBenefit: "Rebuilds ankle & knee control", shortCaution: "Keep wall support handy",
        thumbSrc: "/exercises/10-sports-trauma/thumb-01-single-leg-balance.webp", src: "/exercises/10-sports-trauma/01-single-leg-balance.webp", alt: "01 Single-Leg Balance Hold physiotherapy exercise chart"
      },
      {
        title: "Isometric Wall Sit", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 20–30 sec",
        shortTip: "Slide back down wall slightly with knees aligned above ankles.",
        shortBenefit: "Builds safe quad endurance", shortCaution: "Stop if kneecap aches",
        thumbSrc: "/exercises/10-sports-trauma/thumb-02-isometric-wall-sit.webp", src: "/exercises/10-sports-trauma/02-isometric-wall-sit.webp", alt: "02 Isometric Wall Sit physiotherapy exercise chart"
      },
      {
        title: "Lateral Band Step", focus: "Strength", level: "Intermediate", dosage: "2–3 sets × 10 steps/side",
        shortTip: "Place band above knees and take controlled sideways steps.",
        shortBenefit: "Prevents lateral knee collapse", shortCaution: "Keep toes pointing forward",
        thumbSrc: "/exercises/10-sports-trauma/thumb-03-lateral-band-step.webp", src: "/exercises/10-sports-trauma/03-lateral-band-step.webp", alt: "03 Lateral Band Step physiotherapy exercise chart"
      },
      {
        title: "Supine Hamstring Stretch", focus: "Flexibility", level: "Beginner", dosage: "2 sets × 3 holds/side",
        shortTip: "Loop towel under foot and gently lift straight leg cleanly.",
        shortBenefit: "Releases tight back thigh", shortCaution: "Keep opposite knee relaxed",
        thumbSrc: "/exercises/10-sports-trauma/thumb-04-hamstring-stretch.webp", src: "/exercises/10-sports-trauma/04-hamstring-stretch.webp", alt: "04 Supine Hamstring Stretch physiotherapy exercise chart"
      }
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
      {
        title: "Assisted Arm Elevation", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 8–10 reps",
        shortTip: "Clasp hands together and use stronger arm to lift affected arm.",
        shortBenefit: "Prevents shoulder stiffness", shortCaution: "Lift smoothly within pain-free range",
        thumbSrc: "/exercises/11-paralysis-neuro/thumb-01-assisted-arm-elevation.webp", src: "/exercises/11-paralysis-neuro/01-assisted-arm-elevation.webp", alt: "01 Assisted Arm Elevation physiotherapy exercise chart"
      },
      {
        title: "Seated Weight Shifting", focus: "Stability", level: "Gentle", dosage: "2 sets × 10 slow shifts",
        shortTip: "Sit firmly with both feet flat and slowly shift torso side-to-side.",
        shortBenefit: "Improves sitting balance control", shortCaution: "Ensure stable chair height",
        thumbSrc: "/exercises/11-paralysis-neuro/thumb-02-seated-weight-shifting.webp", src: "/exercises/11-paralysis-neuro/02-seated-weight-shifting.webp", alt: "02 Seated Weight Shifting physiotherapy exercise chart"
      },
      {
        title: "Seated Knee March", focus: "Mobility", level: "Gentle", dosage: "2 sets × 10 lifts/side",
        shortTip: "Sit upright holding chair edges and lift one knee gently up.",
        shortBenefit: "Activates hip flexors for walking", shortCaution: "Avoid leaning backward",
        thumbSrc: "/exercises/11-paralysis-neuro/thumb-03-seated-knee-march.webp", src: "/exercises/11-paralysis-neuro/03-seated-knee-march.webp", alt: "03 Seated Knee March physiotherapy exercise chart"
      },
      {
        title: "Supported Pelvic Bridging", focus: "Strength", level: "Gentle", dosage: "2 sets × 8–10 reps",
        shortTip: "Knees bent on firm bed, lift hips gently using core and glutes.",
        shortBenefit: "Prepares hips for transfers", shortCaution: "Use assistant support if needed",
        thumbSrc: "/exercises/11-paralysis-neuro/thumb-04-supported-bridging.webp", src: "/exercises/11-paralysis-neuro/04-supported-bridging.webp", alt: "04 Supported Pelvic Bridging physiotherapy exercise chart"
      }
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
      {
        title: "Ankle Pumps & Deep Breathing", focus: "Mobility", level: "Gentle", dosage: "Every 1–2 hrs × 15–20 reps",
        shortTip: "Pump ankles smoothly while taking calm deep belly breaths.",
        shortBenefit: "Supports circulation & lungs", shortCaution: "Perform gently after clearance",
        thumbSrc: "/exercises/12-post-surgery-recovery/thumb-01-ankle-pumps-breathing.webp", src: "/exercises/12-post-surgery-recovery/01-ankle-pumps-breathing.webp", alt: "01 Ankle Pumps & Deep Breathing physiotherapy exercise chart"
      },
      {
        title: "Supported Quad Isometric", focus: "Strength", level: "Gentle", dosage: "2–3 sets × 10–12 reps",
        shortTip: "Tighten front thigh pressing back of knee softly down 5 sec.",
        shortBenefit: "Rebuilds early quad control", shortCaution: "Follow surgical weight limits",
        thumbSrc: "/exercises/12-post-surgery-recovery/thumb-02-supported-quad-isometric.webp", src: "/exercises/12-post-surgery-recovery/02-supported-quad-isometric.webp", alt: "02 Supported Quad Isometric physiotherapy exercise chart"
      },
      {
        title: "Bed Heel Slides", focus: "Mobility", level: "Gentle", dosage: "2–3 sets × 10 reps",
        shortTip: "Slide surgical heel gently toward hip along bed sheet cleanly.",
        shortBenefit: "Restores safe joint bend", shortCaution: "Respect surgeon angle limits",
        thumbSrc: "/exercises/12-post-surgery-recovery/thumb-03-bed-heel-slides.webp", src: "/exercises/12-post-surgery-recovery/03-bed-heel-slides.webp", alt: "03 Bed Heel Slides physiotherapy exercise chart"
      },
      {
        title: "Supported Sit-to-Stand Practice", focus: "Strength", level: "Beginner", dosage: "2 sets × 6–8 reps",
        shortTip: "Press steadily through both legs using armrests to rise safely.",
        shortBenefit: "Restores safe daily standing", shortCaution: "Ensure chair will not slide",
        thumbSrc: "/exercises/12-post-surgery-recovery/thumb-04-sit-to-stand.webp", src: "/exercises/12-post-surgery-recovery/04-sit-to-stand.webp", alt: "04 Supported Sit-to-Stand Practice physiotherapy exercise chart"
      }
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
