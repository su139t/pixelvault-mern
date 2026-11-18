"use client";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, LoaderCircle } from "lucide-react";
export default function ImageDetailsEditor({ image, onSave, }) {
    const [tags, setTags] = useState(() => image.tags.join(", "));
    const [description, setDescription] = useState(image.description);
    const [saveStatus, setSaveStatus] = useState("saved");
    const savedValues = useRef({ tags: image.tags.join(", "), description: image.description });
    const latestValues = useRef({ tags, description });
    const saveInFlight = useRef(null);
    latestValues.current = { tags, description };
    useEffect(() => {
        if (tags === savedValues.current.tags && description === savedValues.current.description) {
            setSaveStatus("saved");
            return;
        }
        setSaveStatus("pending");
        const timer = window.setTimeout(async () => {
            const values = { tags, description };
            if (saveInFlight.current)
                await saveInFlight.current.catch(() => undefined);
            if (latestValues.current.tags !== values.tags || latestValues.current.description !== values.description)
                return;
            if (savedValues.current.tags === values.tags && savedValues.current.description === values.description) {
                setSaveStatus("saved");
                return;
            }
            setSaveStatus("saving");
            const request = onSave(image, values.tags, values.description);
            saveInFlight.current = request;
            try {
                await request;
                savedValues.current = values;
                if (latestValues.current.tags === values.tags && latestValues.current.description === values.description)
                    setSaveStatus("saved");
            }
            catch {
                if (latestValues.current.tags === values.tags && latestValues.current.description === values.description)
                    setSaveStatus("error");
            }
            finally {
                if (saveInFlight.current === request)
                    saveInFlight.current = null;
            }
        }, 800);
        return () => window.clearTimeout(timer);
    }, [tags, description, image, onSave]);
    return <div className="edit-fields photo-edit-fields">
    <label>Tags <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="travel, family, work"/></label>
    <label>Description <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a note about this image" rows={3}/></label>
    <div className="autosave-status-row">
      <div className={`autosave-status ${saveStatus}`} aria-live="polite">
        {saveStatus === "pending" && <>Changes save automatically</>}
        {saveStatus === "saving" && <><LoaderCircle size={13} className="spin-icon"/> Saving…</>}
        {saveStatus === "saved" && <><Check size={13}/> Saved</>}
        {saveStatus === "error" && <><AlertCircle size={13}/> Save failed</>}
      </div>
    </div>
  </div>;
}
