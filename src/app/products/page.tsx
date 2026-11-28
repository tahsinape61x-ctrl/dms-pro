"use client";

import React, { useEffect, useState } from "react";
import { Package, Plus, Search, AlertTriangle, ArrowUpCircle, Pencil, Trash2, X, Save, CheckSquare } from "lucide-react";
import { formatCurrency, pcsToBundleText } from "@/lib/format";
import type { Product } from "@/lib/types";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: "",
    size: "",
    category: "Cooking Oil",
    bundle_size: "12",
    cost_price: "",
    unit_price: "",
    bundle_price: "",
    mrp: "",
    current_stock: "0",
    min_stock_alert: "120",
  });

  // Restock modal
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockBundles, setRestockBundles] = useState("5");
  const [restockLoose, setRestockLoose] = useState("0");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Bulk Edit mode
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkEdits, setBulkEdits] = useState<
    Record<number, { bundle_size: string; cost_price: string; unit_price: string; mrp: string; current_stock: string }>
  >({});

  const startBulkEdit = () => {
    const map: Record<
      number,
      { bundle_size: string; cost_price: string; unit_price: string; mrp: string; current_stock: string }
    > = {};
    for (const p of products) {
      map[p.id] = {
        bundle_size: String(p.bundle_size),
        cost_price: String(p.cost_price),
        unit_price: String(p.unit_price),
        mrp: String(p.mrp),
        current_stock: String(p.current_stock),
      };
    }
    setBulkEdits(map);
    setBulkMode(true);
  };

  const saveBulkEdit = async () => {
    setSaving(true);
    try {
      const items = Object.entries(bulkEdits).map(([id, v]) => ({
        id: Number(id),
        bundle_size: Number(v.bundle_size) || 1,
        cost_price: Number(v.cost_price) || 0,
        unit_price: Number(v.unit_price) || 0,
        mrp: Number(v.mrp) || 0,
        current_stock: Number(v.current_stock) || 0,
      }));
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk_update", items }),
      });
      if (!res.ok) throw new Error("Failed to bulk update products");
      setBulkMode(false);
      await loadProducts();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Bulk update failed");
    } finally {
      setSaving(false);
    }
  };

  const loadProducts = async () => {
    const res = await fetch("/api/products");
    const data = await res.json();
    setProducts(data.products ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const categories = ["All", ...Array.from(new Set(products.map((p) => p.category)))];

  const filtered = products.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.size.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "All" || p.category === categoryFilter;
    const matchLow = !onlyLowStock || p.current_stock <= p.min_stock_alert;
    return matchSearch && matchCat && matchLow;
  });

  const openNew = () => {
    setEditing(null);
    setError("");
    setForm({
      name: "",
      size: "",
      category: "General",
      bundle_size: "12",
      cost_price: "",
      unit_price: "",
      bundle_price: "",
      mrp: "",
      current_stock: "0",
      min_stock_alert: "120",
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setError("");
    setForm({
      name: p.name,
      size: p.size,
      category: p.category,
      bundle_size: String(p.bundle_size),
      cost_price: String(p.cost_price),
      unit_price: String(p.unit_price),
      bundle_price: String(p.bundle_price),
      mrp: String(p.mrp),
      current_stock: String(p.current_stock),
      min_stock_alert: String(p.min_stock_alert),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        name: form.name,
        size: form.size,
        category: form.category,
        bundle_size: Number(form.bundle_size),
        cost_price: Number(form.cost_price),
        unit_price: Number(form.unit_price),
        bundle_price: Number(form.bundle_price),
        mrp: Number(form.mrp),
        current_stock: Number(form.current_stock),
        min_stock_alert: Number(form.min_stock_alert),
      };
      const res = await fetch("/api/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save");
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    setSaving(true);
    setError("");
    const addPcs =
      Math.max(0, Number(restockBundles) || 0) * restockTarget.bundle_size +
      Math.max(0, Number(restockLoose) || 0);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restock", id: restockTarget.id, add_pcs: addPcs }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to restock");
      setRestockTarget(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restock");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const res = await fetch(`/api/products?id=${p.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Unable to delete product");
      return;
    }
    await loadProducts();
  };

  const totalStockValue = products.reduce((s, p) => s + p.current_stock * p.unit_price, 0);
  const lowCount = products.filter((p) => p.current_stock <= p.min_stock_alert).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-6 w-6 text-blue-600" />
            Products & Godown Stock
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage bundle sizes, wholesale & MRP pricing, and live godown inventory.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {bulkMode ? (
            <>
              <button
                onClick={() => setBulkMode(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={saveBulkEdit}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save All Changes"}
              </button>
            </>
          ) : (
            <button
              onClick={startBulkEdit}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <CheckSquare className="h-4 w-4 text-blue-600" />
              Bulk Edit Prices &amp; Stock
            </button>
          )}
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Active SKUs</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{products.length}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Live Godown Valuation</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">{formatCurrency(totalStockValue)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">Low Stock Alerts</div>
            <div className={`text-2xl font-bold mt-1 ${lowCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>
              {lowCount} SKU(s)
            </div>
          </div>
          {lowCount > 0 && (
            <button
              onClick={() => setOnlyLowStock(!onlyLowStock)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                onlyLowStock
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              {onlyLowStock ? "Showing Low" : "Filter Low"}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by product name, pack size, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Product & Size</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-center">Bundle Size</th>
                <th className="px-4 py-3 text-right">Unit / Bundle</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-4 py-3 text-right">Godown Stock</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Loading inventory...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isLow = p.current_stock <= p.min_stock_alert;
                  const bEdit = bulkEdits[p.id];
                  if (bulkMode && bEdit) {
                    const updateField = (k: keyof typeof bEdit, val: string) =>
                      setBulkEdits((prev) => ({ ...prev, [p.id]: { ...prev[p.id], [k]: val } }));
                    return (
                      <tr key={p.id} className="bg-blue-50/30">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">{p.size}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{p.category}</td>
                        <td className="px-4 py-2.5 text-center">
                          <input
                            type="number"
                            min="1"
                            value={bEdit.bundle_size}
                            onChange={(e) => updateField("bundle_size", e.target.value)}
                            className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-semibold bg-white"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              step="0.01"
                              title="Purchase Cost"
                              value={bEdit.cost_price}
                              onChange={(e) => updateField("cost_price", e.target.value)}
                              className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs bg-white"
                            />
                            <input
                              type="number"
                              step="0.01"
                              title="Sale Price"
                              value={bEdit.unit_price}
                              onChange={(e) => updateField("unit_price", e.target.value)}
                              className="w-20 rounded-lg border border-blue-300 px-2 py-1 text-right text-xs font-semibold bg-white"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={bEdit.mrp}
                            onChange={(e) => updateField("mrp", e.target.value)}
                            className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs bg-white"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            value={bEdit.current_stock}
                            onChange={(e) => updateField("current_stock", e.target.value)}
                            className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs font-bold bg-white"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-center text-xs text-slate-400">Editing</td>
                        <td className="px-4 py-2.5 text-right text-xs text-slate-400">pcs</td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500">{p.size || "Standard"}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{p.category}</td>
                      <td className="px-4 py-3 text-center font-medium text-slate-700">
                        {p.bundle_size} pcs/bdl
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-semibold text-slate-900">{formatCurrency(p.bundle_price)}/bdl</div>
                        <div className="text-xs text-slate-500">
                          Sale {formatCurrency(p.unit_price)} • Cost {formatCurrency(p.cost_price)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(p.mrp)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-slate-900">
                          {pcsToBundleText(p.current_stock, p.bundle_size)}
                        </div>
                        <div className="text-xs text-slate-500">{p.current_stock} total pcs</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-3 w-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setRestockTarget(p);
                              setRestockBundles("5");
                              setRestockLoose("0");
                              setError("");
                            }}
                            title="Add Godown Stock"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                            Stock In
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Product" : "Add New Product"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{error}</div>}
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Fresh Soybean Oil"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Pack Size</label>
                  <input
                    value={form.size}
                    onChange={(e) => setForm({ ...form, size: e.target.value })}
                    placeholder="e.g. 1 Liter / 500g"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <input
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Pcs per Bundle *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.bundle_size}
                    onChange={(e) => {
                      const bs = Number(e.target.value) || 1;
                      const up = Number(form.unit_price) || 0;
                      setForm({
                        ...form,
                        bundle_size: e.target.value,
                        bundle_price: up > 0 ? String((up * bs).toFixed(2)) : form.bundle_price,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Purchase Cost / Pc (৳) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.cost_price}
                    onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Sale Unit Price (৳) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.unit_price}
                    onChange={(e) => {
                      const up = Number(e.target.value) || 0;
                      const bs = Number(form.bundle_size) || 1;
                      setForm({
                        ...form,
                        unit_price: e.target.value,
                        bundle_price: String((up * bs).toFixed(2)),
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Bundle Price (৳) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.bundle_price}
                    onChange={(e) => setForm({ ...form, bundle_price: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">MRP (৳)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Opening Stock (Pcs)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.current_stock}
                    onChange={(e) => setForm({ ...form, current_stock: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Low Stock Alert (Pcs)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_stock_alert}
                    onChange={(e) => setForm({ ...form, min_stock_alert: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : editing ? "Update Product" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Godown Stock-In</h2>
              <button onClick={() => setRestockTarget(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-sm text-slate-600">
              Adding stock to <span className="font-bold text-slate-900">{restockTarget.name}</span> (
              {restockTarget.bundle_size} pcs/bdl). Current:{" "}
              <span className="font-semibold">{pcsToBundleText(restockTarget.current_stock, restockTarget.bundle_size)}</span>
            </div>
            {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{error}</div>}
            <form onSubmit={handleRestock} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Bundles to Add</label>
                  <input
                    type="number"
                    min="0"
                    value={restockBundles}
                    onChange={(e) => setRestockBundles(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Loose Pcs</label>
                  <input
                    type="number"
                    min="0"
                    value={restockLoose}
                    onChange={(e) => setRestockLoose(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-medium">
                Total Adding:{" "}
                {(Math.max(0, Number(restockBundles) || 0) * restockTarget.bundle_size) +
                  Math.max(0, Number(restockLoose) || 0)}{" "}
                pcs
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  Confirm Stock-In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
