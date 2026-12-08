// Songs live in John's Google Drive folder 'Bedtime Website Music/web', public-link.
// To add a song, add its file id here.
// Playback URL: https://drive.usercontent.google.com/download?id=<ID>&export=download
// The player requests /api/music, which fetches that URL. A browser audio
// request (Sec-Fetch-Dest: audio) is rejected by Drive with 403 HTML.
//
// Track fields:
//   title    - shown in the hero player and on the Music page.
//   artist   - creator/artist credit. The streamed Drive files carry no ID3
//              title/artist tags and the file names don't name a creator, so
//              this is left blank until John confirms the credits.
//   id       - Google Drive file id.
//   fileName - name used for the downloaded file (the Drive file name).
//   price    - optional, for later. Leave it out (or null) while downloads are
//              free. See the paid-download hook in src/Pages/Music/Music.js.

export const PLAYLIST = [
  { title: "BK-BedTIME 01", artist: "", id: "1CJSESgg-2MgRpKLVUvFsvDwpAeGYVfYF", fileName: "BK-BedTIME 01.mp3" },
  { title: "Demons Anthem IV", artist: "", id: "1NU1tU268LQci9SfqbiY2VTbnOFKu4IUz", fileName: "Demons Anthem IV.mp3" },
  { title: "DJ Burnin ft. Queen Lassara – Sweet With A Bite", artist: "", id: "1U7u3_F43JjiMOeFbWgqrrkVcbTI8UYdT", fileName: "DJ Burnin featuring Queen Lassara - Sweet With A Bite.mp3" },
  { title: "DJ Burnin Live from the Lava Region", artist: "", id: "1rRP1LTO3BW8XpnZw6HTpDvhk4G0cfqj0", fileName: "DJ BURNIN LIVE FROM THE LAVA REGION.mp3" },
  { title: "DJ Burnin's Mystics Magic", artist: "", id: "13R6ObJSyuj1_6-iyXt0T4lfZFLS1uuI9", fileName: "DJ BURNINS MYSTICS MAGIC.mp3" },
  { title: "Factions", artist: "", id: "1bNOvEfK0VYXGJMG_F9MbNDdj6gWfpM4Q", fileName: "Factions Suno.mp3" },
  { title: "Frostlands Eternal War", artist: "", id: "1211zVmzc59hZ6-w_mkhc4dspnscn4RFW", fileName: "Frostlands Eternal War.mp3" },
  { title: "Lucid by Nature (Alt)", artist: "", id: "1g25WisWZMeJWJHtCvixabtxKVzwc5y90", fileName: "Lucid by Nature 1.mp3" },
  { title: "Lucid by Nature", artist: "", id: "1KKXgW-PBAw9yhbgx0fPYt6Qs9Qy3X6ZL", fileName: "Lucid by Nature.mp3" },
  { title: "Lucid Realm – Cinematic Theme", artist: "", id: "19FdVtaRAsq6cs4t87JcBy3rNxU_SaKb6", fileName: "Lucid Realm Bedtime Creations Cinematic Theme.mp3" },
  { title: "Lucid Realm – Let's Go", artist: "", id: "1-5t41FlNIdTpFr2lAydxDSrTm33WktiR", fileName: "Lucid Realm Lets Go.mp3" },
  { title: "Lucid Realm – Where Adventure Awaits", artist: "", id: "1n8IJWR45TJDKKrFE7iSfr0Y3Ra0sRkq6", fileName: "Lucid Realm Where Adventure Awaits.mp3" },
  { title: "The Candymen", artist: "", id: "1iEMo8EjuzuXPkz4DpIKEGyNx4-uf2RXr", fileName: "The Candymen 1.mp3" },
  { title: "The Candymen (Alt)", artist: "", id: "15dd1dtSD196JSk85r_m5aCkQdOE9OM-V", fileName: "The Candymen 2.mp3" },
  { title: "The Woodlanders", artist: "", id: "1B5_pouadBZ_g9hJ7bFH5NypQL09m9dPE", fileName: "The Woodlanders.mp3" },
  { title: "Until We Dream Again", artist: "", id: "1lXyhRqBCg1kc0rQ2CSHz22VEyeL_n_gr", fileName: "Until We Dream Again.mp3" },
  { title: "We Bedtime (Instrumental)", artist: "", id: "1dTj-SY9ARGTKlvHk6VIYB8LWKJ5XD94W", fileName: "WE BEDTIME 1.mp3" },
  { title: "We Bedtime", artist: "", id: "1XlRScCQ6c_Ta3_laZFGqyDv2f6kF_0yD", fileName: "WE BEDTIME.mp3" },
  { title: "Windy", artist: "", id: "1xIf0sIxlWt2JM3M-JMMC22aRYkxXj1UY", fileName: "Windy.mp3" },
];

export function downloadUrl(track) {
  const name = track.fileName || `${track.title}.mp3`;
  return `/api/music?id=${encodeURIComponent(track.id)}&download=1&name=${encodeURIComponent(name)}`;
}

export function trackUrl(id) {
  return `/api/music?id=${encodeURIComponent(id)}`;
}
