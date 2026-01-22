import { useState, useRef, useEffect } from "react";

export default function SearchableSelect({
  value,
  onChange,
  options = [],
  disabledOptions = [],
  placeholder = "Select...",
  style = {},
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
      setHighlightIndex(0);
    }
  }, [open]);

  const filtered = options.filter((opt) =>
    opt.toLowerCase().includes(search.toLowerCase())
  );

  const moveHighlight = (dir) => {
    if (!filtered.length) return;
    setHighlightIndex((prev) => {
      let next = prev + dir;
      if (next < 0) next = filtered.length - 1;
      if (next >= filtered.length) next = 0;
      return next;
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        moveHighlight(1);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        moveHighlight(-1);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const opt = filtered[highlightIndex];
      if (!opt) return;
      if (disabledOptions.includes(opt)) return;
      onChange(opt);
      setOpen(false);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div
      ref={wrapperRef}
      style={{ position: "relative", width: "100%", ...style }}
    >
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        style={{
          padding: "8px 10px",
          border: "1px solid #d1d5db",
          borderRadius: 8,
          background: "#fff",
          cursor: "pointer",
          fontSize: "0.85rem",
          minHeight: 32,
          display: "flex",
          alignItems: "center",
        }}
        onClick={() => setOpen((o) => !o)}
      >
        {value || (
          <span style={{ color: "#9ca3af" }}>{placeholder}</span>
        )}
      </div>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "110%",
            left: 0,
            right: 0,
            background: "#fff",
            border: "1px solid #d1d5db",
            borderRadius: 8,
            maxHeight: 220,
            overflowY: "auto",
            zIndex: 50,
            padding: 6,
            boxShadow: "0 4px 10px rgba(15,23,42,0.12)",
          }}
        >
          <input
            ref={inputRef}
            type="text"
            placeholder="Search…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setHighlightIndex(0);
            }}
            onKeyDown={handleKeyDown}
            style={{
              width: "100%",
              padding: "6px 8px",
              fontSize: "0.8rem",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              marginBottom: 6,
            }}
          />

          {filtered.length === 0 ? (
            <div
              style={{
                padding: 8,
                fontSize: "0.8rem",
                color: "#9ca3af",
                textAlign: "center",
              }}
            >
              No matches
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const isDisabled = disabledOptions.includes(opt);
              const isSelected = opt === value;
              const isHighlighted = idx === highlightIndex;

              let bg = "#fff";
              if (isSelected) bg = "#e0f2fe";
              else if (isHighlighted) bg = "#f3f4f6";

              return (
                <div
                  key={opt}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(opt);
                    setOpen(false);
                  }}
                  style={{
                    padding: "6px 10px",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    fontSize: "0.85rem",
                    background: bg,
                    color: isDisabled ? "#9ca3af" : "#0f172a",
                    borderRadius: 6,
                    opacity: isDisabled ? 0.5 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>{opt}</span>
                  {isSelected && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        color: "#2563eb",
                        marginLeft: 8,
                      }}
                    >
                      ✓
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
