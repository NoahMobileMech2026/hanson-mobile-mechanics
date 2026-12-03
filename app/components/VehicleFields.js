"use client";

import { useEffect, useState } from "react";

async function loadOptions(params) {
  const query = new URLSearchParams(params);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let response;
  try {
    response = await fetch("/api/vehicle-catalog?" + query.toString(), {
      cache: "no-store", signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error || "Vehicle lookup failed.");
  }

  return Array.isArray(data?.options) ? data.options : [];
}

export default function VehicleFields({ value, onChange }) {
  const [years,setYears] = useState([]);
  const [makes,setMakes] = useState([]);
  const [models,setModels] = useState([]);
  const [trims,setTrims] = useState([]);
  const [engines,setEngines] = useState([]);
  const [loading,setLoading] = useState("years");
  const [message,setMessage] = useState("");
  const [manual,setManual] = useState(false);

  useEffect(() => {
    let active = true;
    if (manual) return () => { active = false; };
    setLoading("years");
    setMessage("");

    loadOptions({ level:"years" })
      .then((options) => {
        if (!active) return;
        setYears(options);
        if (!options.length) setMessage("No vehicle years were returned.");
      })
      .catch((error) => {
        if (!active) return;
        setYears([]);
        setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading("");
      });

    return () => { active = false; };
  }, [manual]);

  useEffect(() => {
    let active = true;
    if (manual) return () => { active = false; };
    setMakes([]);
    setModels([]);
    setTrims([]);
    setEngines([]);

    if (!value.year) return () => { active = false; };

    setLoading("makes");
    setMessage("");

    loadOptions({ level:"makes", year:value.year })
      .then((options) => {
        if (!active) return;
        setMakes(options);
        if (!options.length) setMessage("No makes were found for that year.");
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading("");
      });

    return () => { active = false; };
  }, [manual, value.year]);

  useEffect(() => {
    let active = true;
    if (manual) return () => { active = false; };
    setModels([]);
    setTrims([]);
    setEngines([]);

    if (!value.year || !value.make) return () => { active = false; };

    setLoading("models");
    setMessage("");

    loadOptions({ level:"models", year:value.year, make:value.make })
      .then((options) => {
        if (!active) return;
        setModels(options);
        if (!options.length) setMessage("No models were found for that year and make.");
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading("");
      });

    return () => { active = false; };
  }, [manual, value.year, value.make]);

  useEffect(() => {
    let active = true;
    if (manual) return () => { active = false; };
    setTrims([]);
    setEngines([]);

    if (!value.year || !value.make || !value.model) return () => { active = false; };

    setLoading("trims");
    setMessage("");

    loadOptions({
      level:"trims",
      year:value.year,
      make:value.make,
      model:value.model
    })
      .then((options) => {
        if (!active) return;
        setTrims(options);
        if (!options.length) setMessage("No trims were found for that exact vehicle.");
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading("");
      });

    return () => { active = false; };
  }, [manual, value.year, value.make, value.model]);

  useEffect(() => {
    let active = true;
    if (manual) return () => { active = false; };
    setEngines([]);

    if (!value.year || !value.make || !value.model || !value.trim) {
      return () => { active = false; };
    }

    setLoading("engines");
    setMessage("");

    loadOptions({
      level:"engines",
      year:value.year,
      make:value.make,
      model:value.model,
      trim:value.trim
    })
      .then((options) => {
        if (!active) return;
        setEngines(options);

        if (options.length === 1 && !value.engine) {
          onChange({ ...value, engine: options[0].value });
        } else if (!options.length) {
          setMessage("No engine choices were found for that exact trim.");
        }
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading("");
      });

    return () => { active = false; };
  }, [manual, value.year, value.make, value.model, value.trim]);

  function change(field,nextValue) {
    const next = { ...value, [field]: nextValue };

    if (field === "year") {
      next.make = "";
      next.model = "";
      next.trim = "";
      next.engine = "";
    } else if (field === "make") {
      next.model = "";
      next.trim = "";
      next.engine = "";
    } else if (field === "model") {
      next.trim = "";
      next.engine = "";
    } else if (field === "trim") {
      next.engine = "";
    }

    onChange(next);
  }

  if (manual) return <>
    {[["year", "Vehicle year"], ["make", "Vehicle make"], ["model", "Vehicle model"], ["trim", "Vehicle trim"], ["engine", "Engine"]].map(([field, label]) => (
      <label key={field}>{label} <span aria-hidden="true">*</span>
        <input required value={value[field] || ""} onChange={(e) => onChange({...value, [field]: e.target.value})}
          placeholder={field === "trim" || field === "engine" ? "Enter details or Not sure" : label}
          inputMode={field === "year" ? "numeric" : "text"} />
      </label>
    ))}
    <div className="vehicle-cascade-note">Enter your vehicle details. If you do not know the trim or engine, enter Not sure. We will confirm the vehicle before selecting parts.</div>
    <button type="button" onClick={() => { setManual(false); onChange({year:"",make:"",model:"",trim:"",engine:""}); }}>Use vehicle lookup instead</button>
  </>;

  return <>
    <label>
      Vehicle year <span aria-hidden="true">*</span>
      <select
        required
        value={value.year || ""}
        onChange={(e)=>change("year",e.target.value)}
      >
        <option value="">{loading==="years" ? "Loading years..." : "Select year"}</option>
        {years.map((item)=><option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>

    <label>
      Vehicle make <span aria-hidden="true">*</span>
      <select
        required
        value={value.make || ""}
        onChange={(e)=>change("make",e.target.value)}
        disabled={!value.year || loading==="makes"}
      >
        <option value="">
          {!value.year ? "Select year first" : loading==="makes" ? "Loading makes..." : "Select make"}
        </option>
        {makes.map((item)=><option key={item.id || item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>

    <label>
      Vehicle model <span aria-hidden="true">*</span>
      <select
        required
        value={value.model || ""}
        onChange={(e)=>change("model",e.target.value)}
        disabled={!value.make || loading==="models"}
      >
        <option value="">
          {!value.make ? "Select make first" : loading==="models" ? "Loading models..." : "Select model"}
        </option>
        {models.map((item)=><option key={item.id || item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>

    <label>
      Vehicle trim <span aria-hidden="true">*</span>
      <select
        required
        value={value.trim || ""}
        onChange={(e)=>change("trim",e.target.value)}
        disabled={!value.model || loading==="trims"}
      >
        <option value="">
          {!value.model ? "Select model first" : loading==="trims" ? "Loading trims..." : "Select trim"}
        </option>
        {trims.filter((item)=>item.value !== "Not sure").map((item)=><option key={item.id || item.value} value={item.value}>{item.label}</option>)}
        <option value="Not sure">Not sure / trim not listed</option>
      </select>
    </label>

    <label>
      Engine <span aria-hidden="true">*</span>
      <select
        required
        value={value.engine || ""}
        onChange={(e)=>change("engine",e.target.value)}
        disabled={!value.trim || loading==="engines"}
      >
        <option value="">
          {!value.trim ? "Select trim first" : loading==="engines" ? "Loading engines..." : "Select engine"}
        </option>
        {engines.filter((item)=>item.value !== "Not sure").map((item)=><option key={item.id || item.value} value={item.value}>{item.label}</option>)}
        <option value="Not sure">Not sure / engine not listed</option>
      </select>
    </label>

    {message && <div className="vehicle-cascade-note" aria-live="polite">{message} You can enter your vehicle manually below.</div>}
    <button type="button" onClick={() => { setManual(true); setLoading(""); setMessage(""); }}>Vehicle not listed? Enter details manually</button>
  </>;
}
