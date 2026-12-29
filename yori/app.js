import { h, render } from "https://esm.sh/preact@10.25.4";
import { useEffect, useMemo, useRef, useState } from "https://esm.sh/preact@10.25.4/hooks";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(h);

const categoryLabels = {
  cooking_introduction: "yori",
  cooking_culture: "moonwha",
  mine: "mine",
  concept: "concept"
};

function getCategoryLabel(categoryKey) {
  return categoryLabels[categoryKey] || categoryKey;
}

function formatInlineMarkdown(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(html`<strong>${token.slice(2, -2)}</strong>`);
    } else if (token.startsWith("`")) {
      parts.push(html`<code>${token.slice(1, -1)}</code>`);
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

const protectedCategories = new Set(["cooking_introduction", "cooking_culture"]);

function RecipeDetail({ recipe, allRecipes, onBack, onDelete }) {
  const isCulture = recipe.category === "cooking_culture";
  const isMine = recipe.category === "mine";
  const isConcept = recipe.category === "concept";
  const canDelete = !protectedCategories.has(recipe.category);
  const matchedRecipe = useMemo(() => {
    if (!isCulture) return null;
    const cleanTitle = recipe.title.trim();
    return allRecipes.find(r => r.category === "cooking_introduction" && r.type === "recipe" && r.title.trim() === cleanTitle) || null;
  }, [recipe, allRecipes, isCulture]);

  return html`
    <main class="article-wrap">
      <a class="back-link" href="#/" onClick=${e => { e.preventDefault(); onBack(); }}>← 목록으로</a>
      <div class="category-bar-row">
        <div class="category-bar">${getCategoryLabel(recipe.category)} - ${recipe.largeCat} - ${recipe.subCat || "someRecipe"}</div>
        ${canDelete ? html`
          <button
            class="delete-btn"
            onClick=${() => onDelete(recipe.id)}
          >Delete</button>
        ` : null}
      </div>
      <hr class="category-divider" />
      <h1 class="detail-title">${recipe.title}</h1>
      <div class=${isConcept ? "concept-detail-layout" : "recipe-detail-layout"}>
        ${recipe.thumb ? html`
          <div class=${isConcept ? "concept-image-col" : "detail-image-col"}>
            <img class="detail-main-img" src=${recipe.thumb} alt=${recipe.title} />
          </div>
        ` : null}
        <div class=${isConcept ? "concept-steps-col" : "detail-steps-col"}>
          ${isConcept ? html`
            <div class="concept-md-body">
              ${recipe.paragraphs.map((line, idx) => {
                const trimmed = line.trim();
                if (trimmed === "---" || trimmed === "***") {
                  return html`<hr key=${idx} class="category-divider" />`;
                }
                if (trimmed.startsWith("#### ")) {
                  return html`<h4 key=${idx} class="concept-h4">${formatInlineMarkdown(trimmed.slice(5))}</h4>`;
                }
                if (trimmed.startsWith("### ")) {
                  return html`<h3 key=${idx} class="concept-h3">${formatInlineMarkdown(trimmed.slice(4))}</h3>`;
                }
                if (trimmed.startsWith("## ")) {
                  return html`<h2 key=${idx} class="concept-h2">${formatInlineMarkdown(trimmed.slice(3))}</h2>`;
                }
                if (trimmed.startsWith("> ")) {
                  return html`<blockquote key=${idx} class="md-quote">${formatInlineMarkdown(trimmed.slice(2))}</blockquote>`;
                }
                const bulletMatch = line.match(/^(\s*)[-*]\s+(.*)$/);
                if (bulletMatch) {
                  const indentLevel = Math.min(Math.floor(bulletMatch[1].length / 2), 3);
                  return html`<div key=${idx} class=${"concept-li concept-indent-" + indentLevel}>• ${formatInlineMarkdown(bulletMatch[2])}</div>`;
                }
                return html`<p key=${idx}>${formatInlineMarkdown(trimmed)}</p>`;
              })}
            </div>
          ` : isCulture ? html`
            <div class="detail-culture-paragraphs">
              ${recipe.paragraphs.map((p, idx) => html`<p key=${idx}>${p}</p>`)}
            </div>
          ` : isMine ? html`
            <div class="detail-culture-paragraphs">
              ${recipe.paragraphs.map((p, idx) => {
                if (p === "---" || p === "***") {
                  return html`<hr key=${idx} class="category-divider" />`;
                }
                if (p.startsWith("> ")) {
                  return html`<blockquote key=${idx} class="md-quote">${formatInlineMarkdown(p.slice(2))}</blockquote>`;
                }
                return html`<p key=${idx}>${formatInlineMarkdown(p)}</p>`;
              })}
            </div>
          ` : (() => {
            const hasNumbered = recipe.paragraphs.some(p => /^\d+\.\s*/.test(p));
            if (!hasNumbered) {
              return html`
                <ol class="detail-steps-list">
                  ${recipe.paragraphs.map((p, idx) => html`<li key=${idx}>${p}</li>`)}
                </ol>
              `;
            }
            const introLines = [];
            const stepLines = [];
            for (const p of recipe.paragraphs) {
              if (/^\d+\.\s*/.test(p)) {
                stepLines.push(p.replace(/^\d+\.\s*/, ""));
              } else if (stepLines.length === 0) {
                introLines.push(p);
              } else {
                stepLines.push(p);
              }
            }
            return html`
              <div class="detail-culture-paragraphs">
                ${introLines.map((p, idx) => html`<p key=${idx}>${p}</p>`)}
              </div>
              <ol class="detail-steps-list">
                ${stepLines.map((p, idx) => html`<li key=${idx}>${p}</li>`)}
              </ol>
            `;
          })()}
          ${matchedRecipe ? html`
            <div class="related-recipe-link">
              <a href=${"#/recipe/" + matchedRecipe.id}>→ 관련 요리법 보기: ${matchedRecipe.title} (${matchedRecipe.subCat})</a>
            </div>
          ` : null}
        </div>
      </div>
    </main>
  `;
}

function App() {
  const [recipes, setRecipes] = useState([]);
  const [categoryIntros, setCategoryIntros] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState("all");
  const [activeLargeCat, setActiveLargeCat] = useState("");
  const [activeSubCat, setActiveSubCat] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(60);
  const [selectedId, setSelectedId] = useState(null);
  const sentinelRef = useRef(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    fetch("/api/recipes")
      .then(res => res.json())
      .then(data => {
        const normalized = (data.recipes || []).map(r => ({
          ...r,
          subCat: r.subCat || "someRecipe"
        }));
        setRecipes(normalized);
        setCategoryIntros(data.categoryIntros || {});
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const m = window.location.hash.match(/^#\/recipe\/(\d+)$/);
      setSelectedId(m ? Number(m[1]) : null);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const baseItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter(r => {
      if (r.type !== "recipe") return false;
      if (r.category === "cooking_culture" && r.largeCat === "cooking_culture") return false;
      const catMatch = activeCat === "all" || r.category === activeCat;
      const textMatch = !q || r.title.toLowerCase().includes(q) || r.subCat.toLowerCase().includes(q) || r.largeCat.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [recipes, activeCat, searchQuery]);

  const categoryGroups = useMemo(() => {
    const map = new Map();
    for (const item of baseItems) {
      if (!map.has(item.largeCat)) map.set(item.largeCat, []);
      const subs = map.get(item.largeCat);
      if (item.subCat !== item.largeCat && !subs.includes(item.subCat)) {
        subs.push(item.subCat);
      }
    }
    return Array.from(map.entries());
  }, [baseItems]);

  const filteredItems = useMemo(() => {
    let list = baseItems;
    if (activeSubCat) {
      list = baseItems.filter(r => r.subCat === activeSubCat);
    } else if (activeLargeCat) {
      list = baseItems.filter(r => r.largeCat === activeLargeCat);
    } else {
      list = [...baseItems];
    }
    list.sort((a, b) => {
      if (a.largeCat !== b.largeCat) return a.largeCat.localeCompare(b.largeCat, "ko");
      if (a.subCat !== b.subCat) return a.subCat.localeCompare(b.subCat, "ko");
      return a.id - b.id;
    });
    return list;
  }, [baseItems, activeLargeCat, activeSubCat]);

  useEffect(() => {
    setVisibleCount(60);
  }, [activeCat, activeLargeCat, activeSubCat, searchQuery]);

  useEffect(() => {
    if (selectedId !== null) {
      window.scrollTo(0, 0);
    } else if (lastScrollYRef.current > 0) {
      requestAnimationFrame(() => {
        window.scrollTo(0, lastScrollYRef.current);
      });
    }
  }, [selectedId]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        setVisibleCount(c => Math.min(c + 60, filteredItems.length));
      }
    }, { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [filteredItems.length, selectedId]);

  if (loading) {
    return html`<div class="container"><p>불러오는 중...</p></div>`;
  }

  const handleDelete = async id => {
    const res = await fetch(`/api/recipes/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setRecipes(prev => prev.filter(r => r.id !== id));
    window.location.hash = "#/";
  };

  if (selectedId !== null) {
    const recipe = recipes.find(r => r.id === selectedId);
    if (recipe) {
      return html`<${RecipeDetail} recipe=${recipe} allRecipes=${recipes} onBack=${() => { window.location.hash = "#/"; }} onDelete=${handleDelete} />`;
    }
  }

  const visibleItems = filteredItems.slice(0, visibleCount);
  const groupedSections = [];
  let currentSub = "";
  for (const item of visibleItems) {
    if (item.subCat !== currentSub) {
      currentSub = item.subCat;
      groupedSections.push({ subCat: currentSub, items: [] });
    }
    groupedSections[groupedSections.length - 1].items.push(item);
  }

  return html`
    <div>
      <header class="site-header">
        <div class="header-inner">
          <h1 class="site-title">요리 로컬 아카이브</h1>
          <div class="controls">
            <input
              class="search-input"
              type="search"
              placeholder="요리 이름 검색..."
              value=${searchQuery}
              onInput=${e => setSearchQuery(e.target.value)}
            />
            <button class=${"filter-btn" + (activeCat === "all" ? " active" : "")} onClick=${() => { setActiveCat("all"); setActiveLargeCat(""); setActiveSubCat(""); }}>전체</button>
            <button class=${"filter-btn" + (activeCat === "cooking_introduction" ? " active" : "")} onClick=${() => { setActiveCat("cooking_introduction"); setActiveLargeCat(""); setActiveSubCat(""); }}>${getCategoryLabel("cooking_introduction")}</button>
            <button class=${"filter-btn" + (activeCat === "cooking_culture" ? " active" : "")} onClick=${() => { setActiveCat("cooking_culture"); setActiveLargeCat(""); setActiveSubCat(""); }}>${getCategoryLabel("cooking_culture")}</button>
            <button class=${"filter-btn" + (activeCat === "mine" ? " active" : "")} onClick=${() => { setActiveCat("mine"); setActiveLargeCat(""); setActiveSubCat(""); }}>${getCategoryLabel("mine")}</button>
            <button class=${"filter-btn" + (activeCat === "concept" ? " active" : "")} onClick=${() => { setActiveCat("concept"); setActiveLargeCat(""); setActiveSubCat(""); }}>${getCategoryLabel("concept")}</button>
          </div>
        </div>
      </header>
      <div class="container">
        <aside class="floating-sidebar">
          <h2 class="sidebar-title">카테고리</h2>
          <ul class="sidebar-list">
            <li>
              <a class=${"sidebar-link" + (activeLargeCat === "" && activeSubCat === "" ? " active" : "")} onClick=${() => { setActiveLargeCat(""); setActiveSubCat(""); }}>전체 보기</a>
            </li>
            ${categoryGroups.map(([largeCat, subs]) => html`
              <li class="sidebar-group" key=${largeCat}>
                <a
                  class=${"sidebar-group-title" + (activeLargeCat === largeCat && activeSubCat === "" ? " active" : "")}
                  onClick=${() => { setActiveLargeCat(largeCat); setActiveSubCat(""); }}
                >${largeCat}</a>
                ${subs.map(sub => html`
                  <a
                    key=${sub}
                    class=${"sidebar-link" + (activeSubCat === sub ? " active" : "")}
                    onClick=${() => { setActiveLargeCat(largeCat); setActiveSubCat(sub); }}
                  >${sub}</a>
                `)}
              </li>
            `)}
          </ul>
        </aside>
        <main class="main-feed">
          <div class="status-bar">총 ${filteredItems.length}개 항목</div>
          ${(activeSubCat && categoryIntros[activeSubCat]) ? html`
            <div class="category-intro-box">
              ${categoryIntros[activeSubCat].map((p, idx) => html`<p key=${idx}>${p}</p>`)}
            </div>
          ` : (activeLargeCat && categoryIntros[activeLargeCat]) ? html`
            <div class="category-intro-box">
              ${categoryIntros[activeLargeCat].map((p, idx) => html`<p key=${idx}>${p}</p>`)}
            </div>
          ` : null}
          ${groupedSections.map(sec => html`
            <section class="category-section" key=${sec.subCat}>
              <div class="category-bar">${sec.subCat}</div>
              <hr class="category-divider" />
              <div class="recipe-grid">
                ${sec.items.map(item => html`
                  <a class="recipe-card" key=${item.id} href=${"#/recipe/" + item.id} onClick=${() => { lastScrollYRef.current = window.scrollY; }}>
                    ${item.thumb ? html`<img class="card-thumb" loading="lazy" src=${item.thumb} alt=${item.title} />` : null}
                    <div class="card-body">
                      <div class="card-cat">${item.subCat}</div>
                      <h2 class="card-title">${item.title}</h2>
                    </div>
                  </a>
                `)}
              </div>
            </section>
          `)}
          <div ref=${sentinelRef} class="scroll-sentinel"></div>
        </main>
      </div>
    </div>
  `;
}

render(html`<${App} />`, document.getElementById("app"));
