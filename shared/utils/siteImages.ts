import type { Img } from '#shared/types/wp'

/**
 * The Home hero's window illustration (public/window-heart.webp, from 2026-12-31), with a blur-up
 * placeholder like every CMS photo (64 px WebP q50, as the CMS makes them). Also the post cards'
 * fallback when a post has no featured image. The earlier illustration is kept as public/window.webp.
 * If you replace the file, remake lqip: magick in.png -resize 64x l.png && cwebp -q 50 l.png -o l.webp
 */
export const WINDOW_IMG: Img = {
  src: '/window-heart.webp',
  srcset: '',
  width: 896,
  height: 874,
  alt: '',
  lqip: 'data:image/webp;base64,UklGRlwFAABXRUJQVlA4WAoAAAAQAAAAPwAAPQAAQUxQSKMBAAANkKNt2zE91x3btrWFbMC2O7vNBtLZrsxKG3Ba266sOb7vLmbeb2b+50/qiJgA/gubDmuTg5ElYyTLlstkgUFGuIktgyz050kp0XXLgBwBGBBYFpUtsMDCwsiioj5s/JBo1pFmIBCIpFBZuUgKUVFAky9ZIndTIloENwUVrYljlJQyCoFTYeVgTZwyCpGJ4MIJOZoVo6iI6QJYIYQTFsGNQrhAE8JbwSxCyikRVE4YxSgogjplFMJKhXVKUeREVBEtJ20UQjgh/s3CCQUpahTC4YqKmMKJqDLBc6WMQjSqiibHkFNtsxgtW3yrNHiZY/Rbe/BJWc/NBNWU6ZveAd16R4Exnz8D5E3C5E0A8iaEVVb28ty8PkE+HGtb9nPHjaWTmgcoXTpK8vaOdhtGNrgHO79Q8MfJC+MXd2hQX49dosonOz+vGquGc3VPM6rOrhwes6pPA3m/5w41/Xzw1uIpzRtA6eJRan57Z+v1Y+r2YPs36vjz1IVxs1s7ZVnIBoEw+nXuEnV+uvNOU6MEMiJHiIpZc+peuv8dXAkDOWAbA6YRBgBWUDggkgMAAFARAJ0BKkAAPgA+0VymTygkoyImGqxJABoJYwDR/4P9AYE3O9xrMtB2S5uk9MqSYT5vGin6vJ9kTYYVZXHXYCFv9i5BQie9V8wiijstTJuDzLK9G0e9AaaooV5hPqc5VwXntFseDBENCJTfH4TxCPtKA1dhS06ErD/drxEoZ50GeY/+qsbg1aC8Qfk5rI8qBeZuAAD+6/jRKXv/vvEaO+f5QWldiBmXcOLi2Ot6FAi8pi6lZ6ZnzfHsMfPSw771i88hK132EgTqhy4mjw3aiQGHVd5x+AOCxDq5FIC/kudYdmtXfV+//fjthmhIdzChYsFFmRKohIGRhz8aJaYZyFmPQMUwLxb97HaBigHzS8djXZ9plgnpCm/xMmrH69HyGPOiUsyGG60p3z65N1ty4mwV/MEgZLaJvD+Bd4lM8XZ1nWroet0ev9wxAfjZwFeRYuZQojfhVEAg//MPnOms2TZUUD1L7vWreN2+LTTpvEuRoPSgjh9/2+Yyr/P1CvDIlZumNjH8WBEMfeIxCpBoVevJnUuRUlJVCLkfXwVNxEL6paZUM9DRmcoiCgnWFqLHop/STWMAq1DpgoBPdUjH6Gg7v8asdICYU0Wo9TitUi17nKRijFdatuM0YfG6cHhY/23l200HmNmtIRg3z/9MWW+PTX90Lvzr2VhvX11Dv++Zi+FEMXu0b8VqNlsUAl5/w+5DCyJvs9TJKe0WY1X2/0ru5oGnASKIg9a111feDPBIucWNXaXEvIm5VEt04bcDZQ2cMTwHOmJEN5PY9fOlFz1KDjxgZ+gkXmbygpxIp0gra1b81IyHnobxOaMwEsRJoz88o5IBoPe3MER8+C39/LVzlB5WfzKN4dl+t9VDIXagczOJVHZd2Po0Lf4ehckK/lR7kIUcPx/qHBo8YfJkNc8iJNVG3FZ1c3w+0teY920/eKSpZ4DVd8G3Mp0AWCryW8hNZ4ngTM96jzZh2mFIfj6lePTBXo0HJfUsVjPCIRpS78Qa90jNY2oksGN1xEn7emCmfnBEC+PYJ8veNMCqKPDy2H25mlmgO/9ui2NTdp2940qDwsSgB9n7tODYW2efO1y5Ps6UPBGNdeMT93pIpCcnMbzn1rfDoMZYqBp8n5nyuJVHza5G4d7fI3tnLRKe9Q69PMbROQ3gGapfJy30pzS6L22a3ywURQSrd1ovKLsiX1Em/96Lzee3N6592H0w2AAA',
}
