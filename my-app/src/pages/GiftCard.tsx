import "../styles/GiftCard.css";
import { useState, useRef, useEffect } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import envelopeBase from "../assets/gift/envelope-no-ribbon.png";
import bowTied from "../assets/gift/bow-1-tied.png";
import bowUnlooping from "../assets/gift/bow-2-unlooping.png";
import bowLoosened from "../assets/gift/bow-3-loosened.png";
import bowUntiedImg from "../assets/gift/bow-4-untied.png";
import emptyBg from "../assets/gift/empty_bg.png";
import popOut from "../assets/gift/pop_out.png";
import letterNoRibbon from "../assets/gift/letter-no-ribbon.png";
import letterRibbon from "../assets/gift/letter-ribbon.png";
import songSrc from "../assets/gift/birthday-song.mp3";

type Stage =
  | "closed"
  | "opening" // flaps peeling open + ribbon untying
  | "popping" // banner rising up out of the card
  | "banner" // fully shown, waiting on the song
  | "crumpling" // banner crumples and gets tossed aside
  | "letter" // final letter shown
  | "closing"; // reverse everything back to closed

type LyricWord = { time: number; text: string };
type LyricLine = LyricWord[];

// PLACEHOLDER ONLY — replace each word's `text` with your real lyrics, and
// set every `time` (in seconds, matching birthday-song.mp3) to the moment
// that word is actually sung. Keep words grouped into the lines/rows you
// want displayed together, and keep times ascending overall. Words up to
// and including the current playback time light up; later words stay dim.
const LYRICS: LyricLine[] = [
  // Line 1: (Ooh-ooh) This shining night
  [
    { time: 0.0, text: "(OOO-OOO) " },
    { time: 0.8, text: "THIS " },
    { time: 1.2, text: "SHINING " },
    { time: 1.7, text: "NIGHT " },
  ],
  // Line 2: A heart as warm as a red sweater
  [
    { time: 2.3, text: "A " },
    { time: 2.7, text: "HEART " },
    { time: 3.1, text: "AS " },
    { time: 3.5, text: "WARM " },
    { time: 3.9, text: "AS " },
    { time: 4.3, text: "A " },
    { time: 4.7, text: "RED " },
    { time: 5.1, text: "SWEATER " },
  ],
  // Line 3: Prepared by the two of us
  [
    { time: 5.8, text: "PREPARED " },
    { time: 6.3, text: "BY " },
    { time: 6.7, text: "THE " },
    { time: 7.1, text: "TWO " },
    { time: 7.5, text: "OF " },
    { time: 7.9, text: "US " },
  ],
  // Line 4: With all our sincerity, this song...
  [
    { time: 8.6, text: "WITH " },
    { time: 9.1, text: "ALL " },
    { time: 9.5, text: "OUR " },
    { time: 10.0, text: "SINCERITY, " },
    { time: 10.5, text: "THIS " },
    { time: 11.0, text: "SONG... " },
  ],
  // Line 5: HAPPY BIRTHDAY JENNY
  [
    { time: 11.8, text: "HAPPY " },
    { time: 12.8, text: "BIRTHDAY " },
    { time: 13.8, text: "JENNY " },
  ],
  // Line 6: The happiest day in the world
  [
    { time: 14.2, text: "THE " },
    { time: 14.8, text: "HAPPIEST " },
    { time: 15.3, text: "DAY " },
    { time: 15.7, text: "IN " },
    { time: 16.0, text: "THE " },
    { time: 16.5, text: "WORLD " },
  ],
  // Line 7: HAPPY BIRTHDAY JENNY
  [
    { time: 17.2, text: "HAPPY " },
    { time: 18.1, text: "BIRTHDAY " },
    { time: 18.9, text: "JENNY " },
  ],
  // Line 8: My heart for you, who is so precious
  [
    { time: 19.6, text: "MY " },
    { time: 20.3, text: "HEART " },
    { time: 20.6, text: "FOR " },
    { time: 20.9, text: "YOU, " },
    { time: 21.2, text: "WHO " },
    { time: 21.5, text: "IS " },
    { time: 21.8, text: "SO " },
    { time: 22.4, text: "PRECIOUS " },
  ],
];

export default function GiftCard() {
  const [stage, setStage] = useState<Stage>("closed");
  const ribbonX = useMotionValue(0);
  const closeRibbonX = useMotionValue(0);
  const closeRibbonY = useMotionValue(0);
  const dragConstraintsRef = useRef<HTMLDivElement>(null);
  const closeRibbonRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [activeLine, setActiveLine] = useState(0);
  const [activeWord, setActiveWord] = useState(0);

  // live drag feedback: which bow frame should be showing, 0 -> 3
  const pull = useTransform(ribbonX, [0, 90], [0, 1]);
  const op0 = useTransform(pull, [0, 0.33, 0.66, 1], [1, 0, 0, 0]);
  const op1 = useTransform(pull, [0, 0.33, 0.66, 1], [0, 1, 0, 0]);
  const op2 = useTransform(pull, [0, 0.33, 0.66, 1], [0, 0, 1, 0]);
  const op3 = useTransform(pull, [0, 0.33, 0.66, 1], [0, 0, 0, 1]);

  // flaps stay shut through "opening" (ribbon is still untying) and only
  // fold open once the untie has finished, i.e. from "popping" onward
  const flapsOpen =
    stage === "popping" || stage === "banner" || stage === "crumpling" || stage === "letter";
  const bowUntied = stage !== "closed"; // opening, popping, banner, crumpling, letter

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (stage === "banner") {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } else if (stage === "closed") {
      audio.pause();
      audio.currentTime = 0;
      setActiveLine(0);
      setActiveWord(0);
    }
  }, [stage]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      const t = audio.currentTime;
      let lineIdx = 0;
      let wordIdx = 0;
      for (let li = 0; li < LYRICS.length; li++) {
        const line = LYRICS[li];
        if (line[0].time <= t) {
          lineIdx = li;
          let wi = 0;
          for (let wj = 0; wj < line.length; wj++) {
            if (line[wj].time <= t) wi = wj;
            else break;
          }
          wordIdx = wi;
        } else {
          break;
        }
      }
      setActiveLine(lineIdx);
      setActiveWord(wordIdx);
    };
    audio.addEventListener("timeupdate", onTimeUpdate);
    return () => audio.removeEventListener("timeupdate", onTimeUpdate);
  }, []);

  const openEnvelope = () => {
    if (stage !== "closed") return;
    setStage("opening");
    setTimeout(() => setStage("popping"), 1600);
    setTimeout(() => setStage("banner"), 1600 + 650);
  };

  const closeEnvelope = () => {
    setStage("closing");
    setTimeout(() => {
      setStage("closed");
      ribbonX.set(0);
      closeRibbonX.set(0);
      closeRibbonY.set(0);
    }, 1350);
  };

  const handleOpenDragEnd = () => {
    if (ribbonX.get() > 60) {
      openEnvelope();
    } else {
      ribbonX.set(0);
    }
  };

  const handleCloseDragEnd = () => {
    const ribbonEl = closeRibbonRef.current;
    const stageEl = dragConstraintsRef.current;
    if (!ribbonEl || !stageEl) return;

    const r = ribbonEl.getBoundingClientRect();
    const s = stageEl.getBoundingClientRect();
    const rCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const sCenter = { x: s.left + s.width / 2, y: s.top + s.height / 2 };
    const dist = Math.hypot(rCenter.x - sCenter.x, rCenter.y - sCenter.y);
    const catchRadius = Math.min(s.width, s.height) * 0.22; // generous middle zone

    if (dist < catchRadius) {
      closeEnvelope();
    } else {
      closeRibbonX.set(0);
      closeRibbonY.set(0);
    }
  };

  // called externally once the song finishes
  const startCrumple = () => {
    setStage("crumpling");
    setTimeout(() => setStage("letter"), 900);
  };

  return (
    <div className="gift-page">
      <div className="gift-stage" ref={dragConstraintsRef}>
      {/* ---------- Reveal layer: sits underneath the flaps at all times ---------- */}
      <div className="reveal-layer">
        <img src={emptyBg} alt="" className="empty-bg-img" />
        <motion.img
          src={popOut}
          alt="Happy Birthday Jenny"
          className="pop-out-img"
          initial={false}
          animate={
            stage === "popping" || stage === "banner"
              ? { y: "0%", opacity: 1 }
              : stage === "crumpling"
              ? { scale: 0.15, rotate: 35, x: "60%", y: "-40%", opacity: 0 }
              : { y: "55%", opacity: 0 }
          }
          transition={{
            duration: stage === "crumpling" ? 0.9 : 0.6,
            ease: stage === "popping" ? "backOut" : "easeInOut",
          }}
        />
        {stage === "banner" && (
          <div className="lyrics-box">
            <motion.p
              key={activeLine}
              className="lyric-line"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              {LYRICS[activeLine]?.map((w, i) => {
                const wordState = i < activeWord ? "sung" : i === activeWord ? "current" : "dim";
                return (
                  <motion.span
                    key={i}
                    className={`lyric-word lyric-word-${wordState}`}
                    initial={false}
                    animate={
                      wordState === "current"
                        ? { scale: [1, 1.22, 1.05], y: [0, -5, -2] }
                        : { scale: 1, y: 0 }
                    }
                    transition={
                      wordState === "current"
                        ? { duration: 0.45, ease: "easeOut", times: [0, 0.5, 1] }
                        : { type: "spring", stiffness: 300, damping: 22 }
                    }
                  >
                    {w.text.trim()}
                  </motion.span>
                );
              })}
            </motion.p>
          </div>
        )}
      </div>

      {/* ---------- Four flap triangles, folding open like paper about
           their outer edge instead of just sliding away ---------- */}
      <motion.div
        className="flap flap-top"
        animate={flapsOpen ? { rotateX: -105, opacity: 0 } : { rotateX: 0, opacity: 1 }}
        transition={{
          duration: 0.7,
          ease: flapsOpen ? "easeIn" : "easeOut",
          delay: flapsOpen ? 0 : 0.6,
        }}
      />
      <motion.div
        className="flap flap-bottom"
        animate={flapsOpen ? { rotateX: 105, opacity: 0 } : { rotateX: 0, opacity: 1 }}
        transition={{
          duration: 0.7,
          ease: flapsOpen ? "easeIn" : "easeOut",
          delay: flapsOpen ? 0.05 : 0.55,
        }}
      />
      <motion.div
        className="flap flap-left"
        animate={flapsOpen ? { rotateY: 105, opacity: 0 } : { rotateY: 0, opacity: 1 }}
        transition={{
          duration: 0.7,
          ease: flapsOpen ? "easeIn" : "easeOut",
          delay: flapsOpen ? 0.1 : 0.5,
        }}
      />
      <motion.div
        className="flap flap-right"
        animate={flapsOpen ? { rotateY: -105, opacity: 0 } : { rotateY: 0, opacity: 1 }}
        transition={{
          duration: 0.7,
          ease: flapsOpen ? "easeIn" : "easeOut",
          delay: flapsOpen ? 0.15 : 0.45,
        }}
      />

      {/* ---------- Ribbon: interactive only while closed, but stays
           mounted through "opening" so the untie animation can play ---------- */}
      {(stage === "closed" || stage === "opening") && (
        <>
          {stage === "closed" && (
            <>
              <motion.div
                className="hint-ring"
                animate={{ scale: [1, 1.35, 1], opacity: [0.8, 0, 0.8] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div
                className="tap-label"
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              >
                tap to open
              </motion.div>
            </>
          )}
          <motion.div
            className="ribbon-hotspot"
            drag={stage === "closed" ? "x" : false}
            dragElastic={0.2}
            dragConstraints={{ left: -10, right: 90 }}
            style={{ x: ribbonX }}
            onDragEnd={stage === "closed" ? handleOpenDragEnd : undefined}
            onClick={stage === "closed" ? openEnvelope : undefined}
            whileTap={stage === "closed" ? { scale: 0.96 } : undefined}
          >
            <div className="bow-frames">
              {!bowUntied ? (
                <>
                  <motion.img src={bowTied} alt="" className="bow-frame" style={{ opacity: op0 }} />
                  <motion.img src={bowUnlooping} alt="" className="bow-frame" style={{ opacity: op1 }} />
                  <motion.img src={bowLoosened} alt="" className="bow-frame" style={{ opacity: op2 }} />
                  <motion.img src={bowUntiedImg} alt="" className="bow-frame" style={{ opacity: op3 }} />
                </>
              ) : (
                <>
                  <motion.img
                    src={bowTied}
                    alt=""
                    className="bow-frame"
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  />
                  <motion.img
                    src={bowUnlooping}
                    alt=""
                    className="bow-frame"
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 0.55, delay: 0.15, times: [0, 0.5, 1] }}
                  />
                  <motion.img
                    src={bowLoosened}
                    alt=""
                    className="bow-frame"
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 0.55, delay: 0.55, times: [0, 0.5, 1] }}
                  />
                  <motion.img
                    src={bowUntiedImg}
                    alt=""
                    className="bow-frame"
                    animate={{ opacity: 1, y: "40%", scale: 0.7 }}
                    transition={{ duration: 0.6, delay: 1.0 }}
                  />
                </>
              )}
            </div>
          </motion.div>
        </>
      )}

      {/* the actual closed envelope image, hidden once flaps open */}
      <motion.img
        src={envelopeBase}
        alt="Closed envelope for Jenny"
        className="envelope-img"
        animate={{ opacity: flapsOpen ? 0 : 1 }}
        transition={{ duration: 0.3, delay: flapsOpen ? 0 : 1.0 }}
      />

      {/* the actual "song" — plays once the banner is fully up, advances to the letter on end */}
      <audio ref={audioRef} src={songSrc} onEnded={startCrumple} preload="auto" />

      {/* ---------- Letter, appears after the crumple ---------- */}
      {(stage === "letter" || stage === "closing") && (
        <motion.div
          className="letter-wrap"
          style={{
            transformOrigin: stage === "closing" ? "center center" : "left center",
            transformPerspective: 1600,
          }}
          initial={{ opacity: 0, rotateY: -100, scale: 1 }}
          animate={
            stage === "closing"
              ? { opacity: 0, rotateY: 0, scale: 0.92 }
              : { opacity: 1, rotateY: 0, scale: 1 }
          }
          transition={{
            duration: stage === "closing" ? 0.45 : 0.65,
            ease: stage === "closing" ? "easeIn" : [0.16, 1, 0.3, 1],
          }}
        >
          <img src={letterNoRibbon} alt="Letter to Jenny" className="letter-img" />
          {/* fold shadow only plays on the open (book-hinge) reveal now — the
              close is a plain crossfade, so no spine shadow needed there */}
          <motion.div
            className="page-fold-shadow"
            aria-hidden
            initial={{ opacity: 0.7 }}
            animate={stage === "closing" ? { opacity: 0 } : { opacity: [0.7, 0.5, 0] }}
            transition={{ duration: stage === "closing" ? 0.2 : 0.65, ease: "easeInOut" }}
          />
          <motion.div
            className="close-ribbon"
            ref={closeRibbonRef}
            drag
            dragElastic={0.4}
            dragMomentum={false}
            style={{ x: closeRibbonX, y: closeRibbonY, touchAction: "none" }}
            onDragEnd={handleCloseDragEnd}
            whileTap={{ scale: 0.95 }}
            whileDrag={{ scale: 1.05 }}
          >
            <img src={letterRibbon} alt="" className="close-ribbon-img" draggable={false} />
          </motion.div>
        </motion.div>
      )}
      </div>
    </div>
  );
}