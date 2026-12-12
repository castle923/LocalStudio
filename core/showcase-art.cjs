'use strict'

const palettes = [
 {glow:'#27e7d0', blue:'#55b9ff', violet:'#a58cff', amber:'#ffad64'},
 {glow:'#b499ff', blue:'#76c1ff', violet:'#e296ff', amber:'#ffcb76'},
 {glow:'#ffa069', blue:'#ffd77a', violet:'#ff998f', amber:'#8eece1'},
 {glow:'#5cdfff', blue:'#47a8ff', violet:'#4caaff', amber:'#ffb65d'},
]

function signals(project) {
 const values = [project?.title, project?.category, project?.summary, project?.url,
  ...(Array.isArray(project?.languages) ? project.languages.slice(0, 16) : []),
  ...(Array.isArray(project?.features) ? project.features.slice(0, 16) : [])]
 return values.filter(value => typeof value === 'string').map(value => value.slice(0, 256)).join(' ').toLowerCase()
}

function subjectFor(project) {
 const text = signals(project)
 if (/robot|robotics|ros(?:2)?\b|lidar|로봇|자율주행|주행|시뮬레이션/.test(text)) return 'robot'
 if (/database|data\s?base|data set|dataset|data pipeline|analytics|sql\b|storage|warehouse|데이터베이스|데이터셋|데이터 분석|데이터 저장|물류창고|저장소/.test(text)) return 'database'
 if (/computer vision|vision|camera|opencv|yolo|비전|카메라|영상 인식/.test(text)) return 'vision'
 if (/\bai\b|agent|llm|neural|machine learning|모델|에이전트|인공지능|학습/.test(text)) return 'nodes'
 if (/browser|website|web app|frontend|typescript|html|ui\/ux|웹사이트|웹앱|브라우저|프론트엔드|포트폴리오/.test(text)) return 'browser'
 return 'architecture'
}

function scene(subject, c) {
 const robot = `<g stroke-linejoin="round">
  <ellipse cx="603" cy="400" rx="260" ry="62" fill="#020c18" opacity=".7" filter="url(#blur)"/>
  <path d="M292 384 524 469 879 343 649 258Z" fill="#0a2234" stroke="${c.glow}" stroke-opacity=".42"/>
  <path d="M315 384 524 460M360 365 567 440M410 348 615 421M465 329 665 400M522 309 714 380M580 285 765 358M355 407 700 286M410 428 756 304M468 445 809 322" fill="none" stroke="#82e8ff" stroke-opacity=".17"/>
  <path d="M452 331 638 266 801 326 616 396Z" fill="#142f43" stroke="${c.blue}" stroke-width="3"/>
  <path d="M452 331 452 354 616 419 616 396Z" fill="#071724" stroke="${c.blue}" stroke-opacity=".65" stroke-width="2"/>
  <path d="M616 396 801 326 801 348 616 419Z" fill="#0d2436" stroke="${c.blue}" stroke-opacity=".7" stroke-width="2"/>
  <path d="M480 329 639 274 771 325 614 380Z" fill="url(#metal)" stroke="#d9f5ff" stroke-opacity=".85" stroke-width="3"/>
  <path d="M514 324 638 282 735 320 613 363Z" fill="#183c53" stroke="${c.glow}" stroke-width="2"/>
  <path d="M543 321 640 289 704 315 610 348Z" fill="#0a1d2b" stroke="${c.blue}" stroke-opacity=".7"/>
  <path d="M485 331 612 376M513 321 641 366M541 311 670 355M571 300 698 344M603 290 727 333M638 284 758 326" stroke="#e9fbff" stroke-opacity=".2"/>
  <g fill="#06121d" stroke="${c.glow}" stroke-width="4"><ellipse cx="501" cy="393" rx="31" ry="42"/><ellipse cx="574" cy="421" rx="29" ry="39"/><ellipse cx="738" cy="360" rx="28" ry="38"/><ellipse cx="665" cy="387" rx="29" ry="39"/></g>
  <g fill="url(#metal)" stroke="#bee9ff" stroke-width="3"><ellipse cx="501" cy="393" rx="17" ry="25"/><ellipse cx="574" cy="421" rx="15" ry="23"/><ellipse cx="738" cy="360" rx="15" ry="23"/><ellipse cx="665" cy="387" rx="16" ry="24"/></g>
  <g fill="${c.glow}" opacity=".9"><circle cx="501" cy="393" r="5"/><circle cx="574" cy="421" r="5"/><circle cx="738" cy="360" r="5"/><circle cx="665" cy="387" r="5"/></g>
  <path d="M630 290 633 250 653 236 678 244 684 277" fill="#10283a" stroke="#a9dcf6" stroke-width="4"/>
  <ellipse cx="658" cy="239" rx="27" ry="15" fill="url(#lens)" stroke="#dffaff" stroke-width="4"/>
  <circle cx="658" cy="237" r="10" fill="${c.glow}" stroke="#efffff" stroke-width="3"/>
  <path d="M654 230 668 233 663 243 651 242Z" fill="#fff" opacity=".8"/>
  <path d="M511 307 529 296 550 301 546 312M712 330 727 319 746 323" fill="none" stroke="${c.amber}" stroke-width="6"/>
 </g>`

 const database = `<g stroke-linejoin="round">
  <ellipse cx="604" cy="447" rx="264" ry="43" fill="#020c18" opacity=".72" filter="url(#blur)"/>
  <path d="M335 400 605 498 875 398 604 304Z" fill="#0b2637" stroke="${c.glow}" stroke-opacity=".5" stroke-width="2"/>
  <path d="M374 400 605 484 837 400M423 382 654 466M475 363 707 447M528 344 759 429M578 326 810 410M391 422 657 323M449 443 716 344M510 465 775 366" fill="none" stroke="#8aeaff" stroke-opacity=".2"/>
  <path d="M444 356C444 380 517 402 608 402S772 380 772 356V412C772 438 698 460 608 460S444 438 444 412Z" fill="#0a1c2a" stroke="${c.blue}" stroke-width="3"/>
  <ellipse cx="608" cy="410" rx="164" ry="52" fill="#102a3b" stroke="${c.glow}" stroke-width="3"/>
  <path d="M463 406C478 426 536 440 608 440S739 426 753 406" fill="none" stroke="#dffaff" stroke-opacity=".62" stroke-width="3"/>
  <path d="M444 356C444 331 518 309 608 309S772 331 772 356V372C772 397 698 419 608 419S444 397 444 372Z" fill="#123249" stroke="${c.violet}" stroke-width="3"/>
  <ellipse cx="608" cy="372" rx="164" ry="52" fill="url(#metal)" stroke="#edfdff" stroke-width="4"/>
  <ellipse cx="608" cy="372" rx="131" ry="38" fill="#102e43" stroke="${c.blue}" stroke-width="3"/>
  <ellipse cx="608" cy="372" rx="105" ry="28" fill="#0a1d2c" stroke="${c.glow}" stroke-width="2"/>
  <path d="M454 372C465 393 530 408 608 408S751 393 762 372" fill="none" stroke="#efffff" stroke-opacity=".72" stroke-width="3"/>
  <path d="M444 272C444 247 518 225 608 225S772 247 772 272V356C772 381 698 403 608 403S444 381 444 356Z" fill="#0c2030" stroke="${c.blue}" stroke-width="4"/>
  <path d="M444 299C444 324 518 346 608 346S772 324 772 299M444 329C444 354 518 376 608 376S772 354 772 329" fill="none" stroke="${c.glow}" stroke-width="3"/>
  <path d="M455 287C476 307 535 321 608 321S740 307 761 287M455 317C476 337 535 351 608 351S740 337 761 317" fill="none" stroke="#dffaff" stroke-opacity=".62" stroke-width="2"/>
  <ellipse cx="608" cy="272" rx="164" ry="52" fill="url(#metal)" stroke="#efffff" stroke-width="4"/>
  <ellipse cx="608" cy="272" rx="132" ry="38" fill="#16384d" stroke="${c.violet}" stroke-width="3"/>
  <ellipse cx="608" cy="272" rx="101" ry="27" fill="#091d2d" stroke="${c.glow}" stroke-width="2"/>
  <path d="M474 272C489 292 545 304 608 304S727 292 742 272" fill="none" stroke="#e8fbff" stroke-opacity=".72" stroke-width="3"/>
  <path d="M608 216V239M608 406V426M456 360 422 373M760 360 794 373" fill="none" stroke="${c.amber}" stroke-width="4" stroke-linecap="round"/>
  <g fill="${c.glow}" stroke="#edffff" stroke-width="3"><circle cx="608" cy="212" r="8"/><circle cx="422" cy="373" r="7"/><circle cx="794" cy="373" r="7"/></g>
  <path d="M414 345V379M803 345V379" stroke="#9defff" stroke-opacity=".64" stroke-width="3"/>
 </g>`

 const nodes = `<g stroke-linejoin="round">
  <ellipse cx="600" cy="335" rx="300" ry="180" fill="none" stroke="${c.blue}" stroke-opacity=".22" stroke-width="2" transform="rotate(-18 600 335)"/>
  <ellipse cx="600" cy="335" rx="254" ry="133" fill="none" stroke="${c.violet}" stroke-opacity=".3" stroke-width="2" transform="rotate(28 600 335)"/>
  <ellipse cx="600" cy="335" rx="204" ry="98" fill="none" stroke="${c.glow}" stroke-opacity=".22" stroke-width="2" transform="rotate(-40 600 335)"/>
  <path d="M370 211 515 304 749 206M370 211 472 440 749 206M515 304 472 440 838 361M515 304 838 361 749 206M472 440 600 370 749 206" fill="none" stroke="#9defff" stroke-opacity=".42" stroke-width="2"/>
  <path d="M397 244 503 308 717 232M495 413 573 369 802 344" fill="none" stroke="${c.glow}" stroke-opacity=".65" stroke-width="3"/>
  <g fill="#0d2b3d" stroke="${c.blue}" stroke-width="4"><path d="M343 194 372 178 401 194 401 226 372 242 343 226Z"/><path d="M725 188 753 172 782 188 782 220 753 236 725 220Z"/><path d="M814 343 842 327 871 343 871 375 842 391 814 375Z"/><path d="M444 423 472 407 501 423 501 455 472 471 444 455Z"/></g>
  <g fill="${c.glow}" stroke="#f1ffff" stroke-width="3"><circle cx="372" cy="210" r="10"/><circle cx="753" cy="204" r="10"/><circle cx="842" cy="359" r="10"/><circle cx="472" cy="439" r="10"/></g>
  <circle cx="600" cy="336" r="113" fill="#071927" stroke="#dffaff" stroke-opacity=".88" stroke-width="4" filter="url(#shadow)"/>
  <circle cx="600" cy="336" r="96" fill="url(#core)" stroke="${c.glow}" stroke-width="4"/>
  <path d="M600 251 659 286 683 345 646 402 584 419 527 382 518 320 554 267Z" fill="url(#metal)" stroke="#e8fdff" stroke-width="4"/>
  <path d="M600 251 600 335 554 267M600 335 659 286M600 335 683 345M600 335 646 402M600 335 584 419M600 335 527 382M600 335 518 320" fill="none" stroke="${c.glow}" stroke-width="3" stroke-opacity=".8"/>
  <circle cx="600" cy="336" r="32" fill="#0a1c2a" stroke="${c.amber}" stroke-width="4"/>
  <circle cx="600" cy="336" r="16" fill="${c.glow}" stroke="#efffff" stroke-width="4"/>
  <circle cx="594" cy="330" r="5" fill="#fff"/>
  <path d="M600 220V241M694 334H717M486 350H511" stroke="${c.amber}" stroke-width="4" stroke-linecap="round"/>
 </g>`

 const browser = `<g stroke-linejoin="round">
  <ellipse cx="604" cy="435" rx="330" ry="43" fill="#020c18" opacity=".72" filter="url(#blur)"/>
  <path d="M357 171 830 171 902 208 424 208Z" fill="#39718c" stroke="#d5f8ff" stroke-width="3"/>
  <path d="M424 208 902 208 902 426 424 426Z" fill="#071a29" stroke="${c.blue}" stroke-width="4"/>
  <path d="M830 171 902 208 902 426 830 389Z" fill="#10324a" stroke="${c.violet}" stroke-width="3"/>
  <path d="M357 171 830 171 830 389 357 389Z" fill="url(#metal)" stroke="#edfbff" stroke-width="5"/>
  <path d="M357 171 830 171 830 209 357 209Z" fill="#112f43" stroke="${c.blue}" stroke-width="2"/>
  <circle cx="382" cy="190" r="5" fill="${c.amber}"/><circle cx="400" cy="190" r="5" fill="${c.violet}"/><circle cx="418" cy="190" r="5" fill="${c.glow}"/>
  <path d="M444 189 524 189M544 189 625 189" stroke="#9ccddd" stroke-width="5" stroke-linecap="round" opacity=".6"/>
  <path d="M379 225 499 225 499 363 379 363Z" fill="#0a2233" stroke="${c.blue}" stroke-opacity=".65" stroke-width="2"/>
  <path d="M393 244 482 244M393 263 468 263M393 282 477 282" stroke="#9dcfe1" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
  <path d="M395 312 470 312 470 347 395 347Z" fill="#163a4e" stroke="${c.glow}" stroke-width="2"/>
  <path d="M524 226 805 226 805 274 524 274Z" fill="#16384d" stroke="${c.violet}" stroke-width="2"/>
  <path d="M539 240 680 240M539 253 747 253" stroke="#c1efff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
  <path d="M524 290 660 290 660 365 524 365Z" fill="#0c2536" stroke="${c.blue}" stroke-width="2"/>
  <path d="M674 290 805 290 805 365 674 365Z" fill="#0c2536" stroke="${c.glow}" stroke-width="2"/>
  <path d="M538 307 641 307M538 322 622 322M538 338 630 338M688 307 790 307M688 322 774 322M688 338 782 338" stroke="#8fc5d9" stroke-opacity=".56" stroke-width="5" stroke-linecap="round"/>
  <path d="M357 389 830 389 902 426 424 426Z" fill="#0b2030" stroke="${c.blue}" stroke-width="3"/>
  <path d="M493 399 678 399 705 412 517 412Z" fill="#183c50" stroke="#94cddd" stroke-opacity=".75" stroke-width="2"/>
  <path d="M730 379 779 379 779 389 730 389Z" fill="${c.amber}" opacity=".9"/>
 </g>`

 const vision = `<g stroke-linejoin="round">
  <ellipse cx="602" cy="423" rx="282" ry="42" fill="#020c18" opacity=".72" filter="url(#blur)"/>
  <path d="M376 223 566 153 817 242 626 316Z" fill="#285268" stroke="#dff9ff" stroke-width="4"/>
  <path d="M376 223 376 341 626 431 626 316Z" fill="#0b2232" stroke="${c.blue}" stroke-width="4"/>
  <path d="M626 316 817 242 817 359 626 431Z" fill="#12354a" stroke="${c.violet}" stroke-width="4"/>
  <path d="M429 220 568 169 760 238 620 290Z" fill="url(#metal)" stroke="#f0ffff" stroke-width="4"/>
  <path d="M500 211 573 184 692 226 620 254Z" fill="#092031" stroke="${c.glow}" stroke-width="3"/>
  <path d="M500 211 500 258 620 301 620 254Z" fill="#102d40" stroke="${c.blue}" stroke-width="3"/>
  <path d="M620 254 692 226 692 273 620 301Z" fill="#071a28" stroke="${c.violet}" stroke-width="3"/>
  <ellipse cx="613" cy="245" rx="122" ry="79" transform="rotate(-20 613 245)" fill="#0a1b29" stroke="#d5f8ff" stroke-width="8"/>
  <ellipse cx="613" cy="245" rx="102" ry="64" transform="rotate(-20 613 245)" fill="url(#lens)" stroke="${c.blue}" stroke-width="7"/>
  <ellipse cx="613" cy="245" rx="76" ry="48" transform="rotate(-20 613 245)" fill="#102c42" stroke="${c.glow}" stroke-width="5"/>
  <ellipse cx="613" cy="245" rx="50" ry="32" transform="rotate(-20 613 245)" fill="url(#core)" stroke="#eefeff" stroke-width="4"/>
  <circle cx="613" cy="245" r="19" fill="#071723" stroke="${c.amber}" stroke-width="4"/>
  <circle cx="613" cy="245" r="8" fill="#f5ffff"/>
  <path d="M515 188 550 175M684 273 713 260M402 325 479 353M700 390 779 360" stroke="#dcfaff" stroke-opacity=".48" stroke-width="4"/>
  <path d="M424 367 473 385M482 389 531 407M666 409 715 392" stroke="${c.glow}" stroke-width="5" stroke-linecap="round"/>
 </g>`

 const architecture = `<g stroke-linejoin="round">
  <ellipse cx="603" cy="426" rx="309" ry="45" fill="#020c18" opacity=".7" filter="url(#blur)"/>
  <path d="M281 369 605 486 923 367 600 251Z" fill="#0a2233" stroke="${c.glow}" stroke-opacity=".45" stroke-width="2"/>
  <path d="M321 367 604 469M368 349 651 452M414 332 697 435M461 315 743 417M509 296 789 400M557 279 836 383M340 390 662 270M400 411 720 291M462 434 779 313M526 457 840 336" stroke="#91eaff" stroke-opacity=".19"/>
  <path d="M379 231 480 193 578 229 477 266Z" fill="#28516a" stroke="#e1faff" stroke-width="3"/>
  <path d="M379 231 379 338 477 374 477 266Z" fill="#10283a" stroke="${c.blue}" stroke-width="3"/>
  <path d="M477 266 578 229 578 336 477 374Z" fill="#0a1b29" stroke="${c.violet}" stroke-width="3"/>
  <path d="M403 245 477 218 552 245 477 273Z" fill="url(#metal)" stroke="${c.glow}" stroke-width="3"/>
  <path d="M423 295 457 307M423 314 457 327M499 296 546 279M499 317 546 300" stroke="#a7e5f5" stroke-width="5" stroke-linecap="round" opacity=".68"/>
  <path d="M610 190 719 149 828 190 719 231Z" fill="#2c5870" stroke="#e1faff" stroke-width="3"/>
  <path d="M610 190 610 309 719 351 719 231Z" fill="#102c3f" stroke="${c.blue}" stroke-width="3"/>
  <path d="M719 231 828 190 828 309 719 351Z" fill="#091d2b" stroke="${c.violet}" stroke-width="3"/>
  <path d="M636 197 719 167 802 198 719 229Z" fill="url(#metal)" stroke="${c.amber}" stroke-width="3"/>
  <path d="M644 268 684 283M644 288 684 303M753 262 803 243M753 284 803 265" stroke="#9ed8ea" stroke-width="5" stroke-linecap="round" opacity=".7"/>
  <path d="M513 321 613 284 703 318 603 356Z" fill="#21485e" stroke="#efffff" stroke-width="3"/>
  <path d="M513 321 513 390 603 424 603 356Z" fill="#0a1e2d" stroke="${c.glow}" stroke-width="3"/>
  <path d="M603 356 703 318 703 387 603 424Z" fill="#0e293a" stroke="${c.blue}" stroke-width="3"/>
  <path d="M540 323 612 297 677 321 603 348Z" fill="url(#metal)" stroke="${c.violet}" stroke-width="3"/>
  <circle cx="603" cy="337" r="12" fill="${c.glow}" stroke="#efffff" stroke-width="3"/>
  <path d="M480 267 543 309M719 231 669 302M603 356 479 339M703 352 795 309" fill="none" stroke="${c.glow}" stroke-width="3" stroke-dasharray="5 12"/>
 </g>`

 return ({robot, database, nodes, browser, vision, architecture})[subject]
}

function artwork(project, index = 0) {
 const subject = subjectFor(project || {})
 const position = Number(index)
 const color = palettes[(Number.isFinite(position) ? Math.abs(Math.trunc(position)) : 0) % palettes.length]
 const label = ({robot:'Robotics illustration', database:'Data-storage illustration', vision:'Computer-vision illustration', nodes:'AI-network illustration', browser:'Web-interface illustration', architecture:'Software-architecture illustration'})[subject]
 const drawing = scene(subject, color)
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet">
 <defs>
  <linearGradient id="back" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#102e43"/><stop offset=".52" stop-color="#081b2b"/><stop offset="1" stop-color="#10152f"/></linearGradient>
  <linearGradient id="metal" x1=".12" y1="0" x2=".88" y2="1"><stop stop-color="#e6fbff"/><stop offset=".25" stop-color="#80c9e2"/><stop offset=".58" stop-color="#42738f"/><stop offset="1" stop-color="#102b41"/></linearGradient>
  <radialGradient id="lens" cx=".35" cy=".3" r=".75"><stop stop-color="#f3ffff"/><stop offset=".22" stop-color="${color.glow}" stop-opacity=".8"/><stop offset=".58" stop-color="#377dac"/><stop offset="1" stop-color="#0b1a35"/></radialGradient>
  <radialGradient id="core" cx=".35" cy=".3" r=".8"><stop stop-color="#ecffff"/><stop offset=".2" stop-color="${color.glow}"/><stop offset=".62" stop-color="#256e99"/><stop offset="1" stop-color="#111630"/></radialGradient>
  <radialGradient id="atmosphere"><stop stop-color="${color.glow}" stop-opacity=".3"/><stop offset="1" stop-color="${color.glow}" stop-opacity="0"/></radialGradient>
  <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#8cdeec" stroke-opacity=".075" stroke-width="1"/></pattern>
  <filter id="blur" x="-.3" y="-.8" width="1.6" height="2.6"><feGaussianBlur stdDeviation="17"/></filter>
  <filter id="shadow" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur in="SourceAlpha" stdDeviation="8" result="blur"/><feFlood flood-color="${color.glow}" flood-opacity=".35"/><feComposite in2="blur" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 </defs>
 <rect width="1200" height="600" fill="url(#back)"/>
 <ellipse cx="602" cy="302" rx="485" ry="334" fill="url(#atmosphere)"/>
 <ellipse cx="1016" cy="138" rx="233" ry="174" fill="${color.violet}" opacity=".08" filter="url(#blur)"/>
 <rect width="1200" height="600" fill="url(#grid)"/>
 <path d="M0 492H1200M0 523H1200M0 553H1200" stroke="#a6eaff" stroke-opacity=".08"/>
 <path d="M133 0V600M1065 0V600" stroke="#93def2" stroke-opacity=".06"/>
 <path d="M64 110H194M1010 80H1144M996 515H1157" stroke="${color.glow}" stroke-opacity=".48" stroke-width="2"/>
 <path d="M65 118H103M1100 88H1138M1051 523H1110" stroke="#efffff" stroke-opacity=".48" stroke-width="2"/>
 <circle cx="176" cy="119" r="4" fill="${color.amber}"/><circle cx="1032" cy="89" r="4" fill="${color.glow}"/><circle cx="1137" cy="523" r="4" fill="${color.violet}"/>
 <path d="M206 480C322 463 367 450 433 434M995 455C920 438 871 427 812 408" fill="none" stroke="${color.blue}" stroke-opacity=".32" stroke-width="2" stroke-dasharray="3 10"/>
 <g fill="#d8fbff"><circle cx="181" cy="225" r="2" opacity=".48"/><circle cx="993" cy="203" r="3" opacity=".58"/><circle cx="934" cy="474" r="2" opacity=".65"/><circle cx="281" cy="178" r="2" opacity=".42"/><circle cx="882" cy="123" r="2" opacity=".48"/><circle cx="1014" cy="303" r="2" opacity=".52"/><circle cx="304" cy="470" r="2" opacity=".48"/><circle cx="762" cy="96" r="2" opacity=".45"/></g>
 <g transform="translate(600 300) scale(1.3) translate(-600 -300)">${drawing}</g>
 <path d="M34 34H78M34 34V78M1166 34H1122M1166 34V78M34 566H78M34 566V522M1166 566H1122M1166 566V522" fill="none" stroke="#bfefff" stroke-opacity=".38" stroke-width="2"/>
 </svg>`
 return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64')
}

module.exports = {artwork}
