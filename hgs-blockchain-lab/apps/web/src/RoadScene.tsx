export function RoadScene({
  phase,
  plate,
  operatorName,
  color,
  animate = false,
}: {
  phase: "idle" | "scanning" | "ready" | "passed" | "rejected";
  plate: string;
  operatorName: string;
  color: string;
  animate?: boolean;
}) {
  return (
    <div
      className={`road-scene road-${phase} ${animate ? "road-animate" : ""}`}
      data-testid="road-scene"
      data-phase={phase}
    >
      <svg
        viewBox="0 0 540 175"
        role="img"
        aria-label={`Araç ve ${operatorName} gişesi`}
      >
        <path d="M0 103 Q120 85 240 103T540 103 V175 H0Z" fill="#dce8d8" />
        <rect x="0" y="120" width="540" height="45" fill="#26384b" />
        <path
          d="M0 143H540"
          stroke="#e6edf5"
          strokeDasharray="17 13"
          strokeWidth="2"
        />
        <path
          d="M60 118v-38m-17 17 17-32 17 32"
          stroke="#96b89e"
          strokeWidth="5"
          fill="none"
        />
        <path
          d="M468 117v-44m-22 22 22-38 22 38"
          stroke="#96b89e"
          strokeWidth="6"
          fill="none"
        />
        <g className="toll">
          <rect x="325" y="44" width="105" height="18" rx="3" fill={color} />
          <rect x="333" y="62" width="8" height="70" fill="#acb6c0" />
          <rect x="414" y="62" width="8" height="70" fill="#acb6c0" />
          <rect
            x="354"
            y="84"
            width="31"
            height="48"
            rx="3"
            fill="#fff"
            stroke="#b5c2cf"
          />
          <rect x="360" y="91" width="19" height="13" rx="2" fill="#c7dde6" />
          <rect x="387" y="107" width="5" height="28" fill="#708697" />
          <path
            className="barrier-arm"
            d="M391 111H421"
            stroke="#f87171"
            strokeWidth="5"
          />
          <circle cx="402" cy="75" r="4" className="gate-signal" />
          <path
            className="plate-scan"
            d="M336 83L270 147"
            stroke="#38bdf8"
            strokeWidth="3"
          />
          <text
            x="378"
            y="36"
            textAnchor="middle"
            fill="#4b6273"
            fontSize="12"
            fontWeight="700"
          >
            {operatorName}
          </text>
        </g>
        <g className="car">
          <path d="M93 124l11-17h42l13 17 12 4v17H80v-17Z" fill="#2563eb" />
          <path d="M110 111h28l8 12h-44Z" fill="#cce4ff" />
          <rect x="83" y="131" width="8" height="5" rx="2" fill="#dce9ff" />
          <rect x="161" y="131" width="7" height="5" rx="2" fill="#fde68a" />
          <circle cx="101" cy="145" r="8" fill="#132139" />
          <circle cx="151" cy="145" r="8" fill="#132139" />
          <circle cx="101" cy="145" r="3" fill="#b8cadb" />
          <circle cx="151" cy="145" r="3" fill="#b8cadb" />
          <rect x="103" y="128" width="47" height="10" rx="2" fill="white" />
          <text x="126" y="135" textAnchor="middle" fontSize="6" fill="#172b42">
            {plate}
          </text>
        </g>
      </svg>
      <span className="road-caption">
        {
          {
            idle: "Araç hazır · plaka okumasını başlatın",
            scanning: "Araç yaklaşıyor · plaka okunuyor",
            ready: "Plaka eşleşti · operatör kaydı bekleniyor",
            passed: "Geçiş kaydı onaylandı · mali adımlar elle devam eder",
            rejected: "Okuma tamamlandı · geçiş başlatılamadı",
          }[phase]
        }
      </span>
    </div>
  );
}
