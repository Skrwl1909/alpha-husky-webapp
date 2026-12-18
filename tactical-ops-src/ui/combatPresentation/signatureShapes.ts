/** Original, transparent vector plates. No borrowed paths or external runtime.
 * Sweep / core / breakup are separate so the contact reads before dissipation. */
export const SIGNATURE = {
 steel:{
  sweep:"M-45 17Q-25-34 42-27Q9-21-12 0Q-30 23-45 17Z M-35 23Q-9-4 38-17Q1-5-17 19Z",
  core:"M-41 14Q-18-26 39-26 M-34 20Q-8-7 33-17",
  fragments:"M19-22l15-11-5 12Z M22-11l16-4-7 8Z M9-25l-1-13 7 9Z M7 5l16-7-6 8Z M-13-18l-9-10 13 5Z M34-26l9-4-5 5Z"
 },
 frost:{
  sweep:"M-43 14L-17-6-31-23-4-13 5-35 12-12 34-28 27-6 46 0 24 9 28 30 6 17-9 31-10 13Z",
  core:"M-30 11L0-4 5-22 10-6 31-17 M-14-17L-6-4-20 4 M-4 9l9-12 19 10 M-4 9l-2 14m11-26 11 21",
  fragments:"M-31-12l-14-11 7 18Z M-21 18l-17 10 10-2Z M21-19l10-22-1 21Z M31 8l15 3-13 3Z M10 20l9 17-9-8Z M-5-26l-6-15-2 12Z"
 },
 guard:{
  sweep:"M-27 13L-31-13 0-27 31-13 28 13 0 30Z M-22 11L0 22 22 11 24-10 0-20-24-10Z",
  core:"M-27 13L-31-13 0-27 31-13 28 13 0 30Z M-23 11L0 24 23 11 M-24-10L0-21 24-10 M0-7l5 7-5 7-5-7Z",
  fragments:"M0-29l2-5-2-5-2 5Z M-32-15l-6 1-4 5Z M32-15l6 1 4 5Z M-23 19l-5 8 6-3Z M23 19l5 8-6-3Z"
 },
 bleed:{
  sweep:"M-15-3Q-8-2-11 10Q-13 15-18 10Z M0-13Q8-9 5 8Q0 12-4 7Z M11 6Q16 7 15 17Q12 20 9 16Z",
  core:"M-14 3l-2 6 M1-7l1 11 M13 11v5",
  fragments:""
 }
} as const;
