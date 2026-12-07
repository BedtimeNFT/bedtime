// Songs live in John's Google Drive folder 'Bedtime Website Music/web', public-link.
// To add a song, add its file id here.
// Playback URL: https://drive.usercontent.google.com/download?id=<ID>&export=download
// The player requests /api/music, which fetches that URL. A browser audio
// request (Sec-Fetch-Dest: audio) is rejected by Drive with 403 HTML.

export const PLAYLIST = [
  { title: "BK-BedTIME 01", id: "1CJSESgg-2MgRpKLVUvFsvDwpAeGYVfYF" },
  { title: "Demons Anthem IV", id: "1NU1tU268LQci9SfqbiY2VTbnOFKu4IUz" },
  { title: "DJ Burnin ft. Queen Lassara – Sweet With A Bite", id: "1U7u3_F43JjiMOeFbWgqrrkVcbTI8UYdT" },
  { title: "DJ Burnin Live from the Lava Region", id: "1rRP1LTO3BW8XpnZw6HTpDvhk4G0cfqj0" },
  { title: "DJ Burnin's Mystics Magic", id: "13R6ObJSyuj1_6-iyXt0T4lfZFLS1uuI9" },
  { title: "Factions", id: "1bNOvEfK0VYXGJMG_F9MbNDdj6gWfpM4Q" },
  { title: "Frostlands Eternal War", id: "1211zVmzc59hZ6-w_mkhc4dspnscn4RFW" },
  { title: "Lucid by Nature (Alt)", id: "1g25WisWZMeJWJHtCvixabtxKVzwc5y90" },
  { title: "Lucid by Nature", id: "1KKXgW-PBAw9yhbgx0fPYt6Qs9Qy3X6ZL" },
  { title: "Lucid Realm – Cinematic Theme", id: "19FdVtaRAsq6cs4t87JcBy3rNxU_SaKb6" },
  { title: "Lucid Realm – Let's Go", id: "1-5t41FlNIdTpFr2lAydxDSrTm33WktiR" },
  { title: "Lucid Realm – Where Adventure Awaits", id: "1n8IJWR45TJDKKrFE7iSfr0Y3Ra0sRkq6" },
  { title: "The Candymen", id: "1iEMo8EjuzuXPkz4DpIKEGyNx4-uf2RXr" },
  { title: "The Candymen (Alt)", id: "15dd1dtSD196JSk85r_m5aCkQdOE9OM-V" },
  { title: "The Woodlanders", id: "1B5_pouadBZ_g9hJ7bFH5NypQL09m9dPE" },
  { title: "Until We Dream Again", id: "1lXyhRqBCg1kc0rQ2CSHz22VEyeL_n_gr" },
  { title: "We Bedtime (Instrumental)", id: "1dTj-SY9ARGTKlvHk6VIYB8LWKJ5XD94W" },
  { title: "We Bedtime", id: "1XlRScCQ6c_Ta3_laZFGqyDv2f6kF_0yD" },
  { title: "Windy", id: "1xIf0sIxlWt2JM3M-JMMC22aRYkxXj1UY" },
];

export function trackUrl(id) {
  return `/api/music?id=${encodeURIComponent(id)}`;
}
