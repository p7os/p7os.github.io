import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Note, NoteBlock, NoteBlockType } from '../types.ts';
import { TextIcon, ImageIcon, MicIcon, VideoIcon, TrashIcon, CheckIcon, CameraIcon, SwitchCameraIcon } from './icons.tsx';
import { Modal } from './Modal.tsx';
import { useToast } from './Toast.tsx';

interface NoteEditorProps {
    note: Note;
    onSave: (note: Note) => void;
    onCancel: () => void;
}

const fileToBase64 = (file: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

const MediaRecorderComponent: React.FC<{ type: 'audio' | 'video'; onRecord: (dataUrl: string) => void }> = ({ type, onRecord }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const { addToast } = useToast();

    const startRecording = async () => {
        try {
            if (!navigator.mediaDevices?.getUserMedia) {
                addToast(`${type === 'video' ? 'Video' : 'Audio'} recording is not supported in this browser`, 'error');
                return;
            }
            const constraints = type === 'video' ? { video: true, audio: true } : { audio: true };
            const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
            setStream(mediaStream);
            setIsRecording(true);
            mediaRecorderRef.current = new MediaRecorder(mediaStream);
            mediaRecorderRef.current.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };
            mediaRecorderRef.current.onstop = () => {
                const recordedMimeType =
                    mediaRecorderRef.current?.mimeType ||
                    chunksRef.current[0]?.type ||
                    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(`${type}/webm`)
                        ? `${type}/webm`
                        : `${type}/mp4`);
                const blob = new Blob(chunksRef.current, { type: recordedMimeType });
                fileToBase64(blob).then(onRecord);
                chunksRef.current = [];
            };
            mediaRecorderRef.current.start();
        } catch (err: any) {
            console.error(`Error starting ${type} recording:`, err);
            addToast(`Could not start ${type} recording. Please ensure permissions are granted`, 'error');
        }
    };

    const stopRecording = () => {
        mediaRecorderRef.current?.stop();
        stream?.getTracks().forEach(track => track.stop());
        setStream(null);
        setIsRecording(false);
    };
    
    useEffect(() => {
        return () => {
             stream?.getTracks().forEach(track => track.stop());
        }
    }, [stream]);

    return (
        <div className="my-2">
            <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`w-full p-2 rounded-md font-semibold flex items-center justify-center gap-2 ${isRecording ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-brand-blue hover:bg-brand-blue/80 text-white'}`}
            >
                {isRecording ? `Stop Recording ${type}` : `Start Recording ${type}`}
            </button>
            {isRecording && type === 'video' && stream && (
                <video ref={el => { if (el) el.srcObject = stream; }} autoPlay playsInline muted className="w-full mt-2 rounded-md bg-black"></video>
            )}
        </div>
    );
};

const CameraCapture: React.FC<{ onCapture: (dataUrl: string) => void; }> = ({ onCapture }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [activeDeviceIndex, setActiveDeviceIndex] = useState(0);
    const { addToast } = useToast();

    useEffect(() => {
        let isMounted = true;
        const setupCameras = async () => {
            try {
                if (!navigator.mediaDevices?.getUserMedia || !navigator.mediaDevices?.enumerateDevices) {
                    addToast("Camera access is not supported in this browser.", 'error');
                    return;
                }
                // Request permission and get device list
                const permStream = await navigator.mediaDevices.getUserMedia({ video: true });
                permStream.getTracks().forEach(track => track.stop());
                const allDevices = await navigator.mediaDevices.enumerateDevices();
                const videoDevices = allDevices.filter(d => d.kind === 'videoinput');
                
                if (!isMounted) return;

                if (videoDevices.length > 0) {
                    const frontCameraIndex = videoDevices.findIndex(d => d.label.toLowerCase().includes('front'));
                    const initialIndex = frontCameraIndex !== -1 ? frontCameraIndex : 0;
                    setDevices(videoDevices);
                    setActiveDeviceIndex(initialIndex);
                } else {
                     addToast("No camera found", "error");
                }
            } catch (err) {
                console.error("Error initializing cameras:", err);
                addToast("Could not access camera. Please ensure permissions are granted.", 'error');
            }
        };
        setupCameras();
        return () => { isMounted = false; };
    }, [addToast]);
    
    useEffect(() => {
        if (devices.length === 0) return;

        let cancelled = false;
        let stream: MediaStream | null = null;
        const startStream = async () => {
            const deviceId = devices[activeDeviceIndex]?.deviceId;
            const constraints = { video: deviceId ? { deviceId: { exact: deviceId } } : true };
            try {
                try {
                    stream = await navigator.mediaDevices.getUserMedia(constraints);
                } catch {
                    stream = await navigator.mediaDevices.getUserMedia({ video: true });
                }
                if (cancelled) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            } catch (err) {
                 console.error("Error switching camera:", err);
                 if (!cancelled) {
                     addToast("Failed to switch camera.", 'error');
                 }
            }
        };
        startStream();
        
        return () => {
             cancelled = true;
             stream?.getTracks().forEach(track => track.stop());
        }
    }, [activeDeviceIndex, devices, addToast]);


    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.videoWidth > 0 && video.videoHeight > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const context = canvas.getContext('2d');
            context?.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            onCapture(dataUrl);
        } else {
            addToast("Camera is still initializing. Please try again.", "info");
        }
    };
    
    const handleSwitchCamera = () => {
        if (devices.length > 1) {
            setActiveDeviceIndex(prev => (prev + 1) % devices.length);
        }
    };


    return (
        <div>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-auto bg-black rounded"></video>
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <div className="mt-4 flex gap-2">
                 {devices.length > 1 && (
                    <button onClick={handleSwitchCamera} className="w-full bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2">
                        <SwitchCameraIcon /> Switch
                    </button>
                )}
                <button onClick={handleCapture} className="w-full bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2">
                    <CameraIcon /> Capture
                </button>
            </div>
        </div>
    );
};

export const NoteEditor: React.FC<NoteEditorProps> = ({ note, onSave, onCancel }) => {
    const [editedNote, setEditedNote] = useState<Note>(note);
    const [activeModal, setActiveModal] = useState<NoteBlockType | 'camera' | null>(null);
    const [isDiscardModalOpen, setIsDiscardModalOpen] = useState(false);
    const isMountedRef = useRef(true);
    const { addToast } = useToast();

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        setEditedNote(note);
        setIsDiscardModalOpen(false);
    }, [note]);

    const hasUnsavedChanges =
        editedNote.title !== note.title ||
        editedNote.content.length !== note.content.length ||
        editedNote.content.some((block, index) => {
            const original = note.content[index];
            return !original || block.id !== original.id || block.type !== original.type || block.content !== original.content;
        });

    const handleCancelClick = () => {
        if (hasUnsavedChanges) {
            setIsDiscardModalOpen(true);
        } else {
            onCancel();
        }
    };

    const updateTitle = (newTitle: string) => {
        setEditedNote(prev => ({ ...prev, title: newTitle, lastModified: Date.now() }));
    };

    const updateBlockContent = (blockId: string, content: string) => {
        setEditedNote(prev => ({
            ...prev,
            content: prev.content.map(b => b.id === blockId ? { ...b, content } : b),
            lastModified: Date.now(),
        }));
    };

    const addBlock = (type: NoteBlockType, content: string = '') => {
        const newBlock: NoteBlock = {
            id: `block-${Date.now()}-${Math.random()}`,
            type,
            content,
        };
        setEditedNote(prev => ({
            ...prev,
            content: [...prev.content, newBlock],
            lastModified: Date.now(),
        }));
    };

    const deleteBlock = (blockId: string) => {
        const blockIndex = editedNote.content.findIndex(b => b.id === blockId);
        if (blockIndex === -1) return;
        const deletedBlock = editedNote.content[blockIndex];

        setEditedNote(prev => ({
            ...prev,
            content: prev.content.filter(b => b.id !== blockId),
            lastModified: Date.now(),
        }));

        addToast(
            "Block removed",
            "info",
            {
                label: "Undo",
                onClick: () => {
                    if (!isMountedRef.current) return;
                    setEditedNote(prev => {
                        if (prev.content.some(b => b.id === deletedBlock.id)) return prev;
                        const nextContent = [...prev.content];
                        nextContent.splice(Math.min(blockIndex, nextContent.length), 0, deletedBlock);
                        return { ...prev, content: nextContent, lastModified: Date.now() };
                    });
                }
            },
            8000
        );
    };

    const warnIfLargeMedia = (sizeBytes: number) => {
        if (sizeBytes > 15 * 1024 * 1024) {
            addToast("Large media file added. Large videos or photos may slow down JSON backups.", "info");
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                warnIfLargeMedia(file.size);
                const dataUrl = await fileToBase64(file);
                addBlock('image', dataUrl);
            } catch (error) {
                console.error("Error converting file to base64:", error);
                addToast("Failed to upload image.", "error");
            }
        }
        e.target.value = ''; // Reset file input
    };

    const handleMediaRecord = (dataUrl: string) => {
        if (activeModal === 'audio' || activeModal === 'video') {
            const estimatedBytes = Math.round((dataUrl.length * 3) / 4);
            warnIfLargeMedia(estimatedBytes);
            addBlock(activeModal, dataUrl);
        }
        setActiveModal(null);
    };

    const handleCapture = (dataUrl: string) => {
        addBlock('image', dataUrl);
        setActiveModal(null);
    };
    
    const closeModal = () => {
        setActiveModal(null);
    }

    return (
        <div className="flex flex-col h-full">
            <div className="p-2">
                <input
                    type="text"
                    placeholder="Note Title"
                    value={editedNote.title}
                    onChange={(e) => updateTitle(e.target.value)}
                    className="w-full text-2xl font-bold bg-transparent focus:outline-none border-b-2 border-[var(--border-color)] focus:border-brand-blue p-2 mb-4 text-[var(--header-text-color)]"
                />

                {editedNote.content.map(block => (
                    <div key={block.id} className="group relative mb-4">
                        {block.type === 'text' ? (
                            <textarea
                                value={block.content}
                                onChange={(e) => updateBlockContent(block.id, e.target.value)}
                                placeholder="Start writing..."
                                className="w-full min-h-[120px] bg-[var(--input-bg)] text-[var(--text-color)] p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-blue"
                                rows={5}
                            />
                        ) : block.type === 'image' ? (
                            <img src={block.content} alt={block.type} className="max-w-full rounded-md my-2" style={{maxHeight: '400px'}} />
                        ) : block.type === 'audio' ? (
                            <audio controls src={block.content} className="w-full my-2" />
                        ) : block.type === 'video' ? (
                            <video controls src={block.content} className="max-w-full rounded-md my-2" style={{maxHeight: '400px'}} />
                        ) : null}
                        
                        <button onClick={() => deleteBlock(block.id)} className="absolute top-2 right-2 bg-black/60 text-white p-1.5 md:p-1 rounded-full opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-opacity focus:opacity-100" aria-label="Delete block">
                            <TrashIcon className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>

            <div className="p-4 mt-auto border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                    <button onClick={() => addBlock('text')} className="p-2 rounded-md bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)]" title="Add Text"><TextIcon /></button>
                    <label className="p-2 rounded-md bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)] cursor-pointer" title="Upload Image">
                        <ImageIcon />
                        <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </label>
                    <button onClick={() => setActiveModal('camera')} className="p-2 rounded-md bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)]" title="Take Photo"><CameraIcon /></button>
                    <button onClick={() => setActiveModal('audio')} className="p-2 rounded-md bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)]" title="Record Audio"><MicIcon /></button>
                    <button onClick={() => setActiveModal('video')} className="p-2 rounded-md bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)]" title="Record Video"><VideoIcon /></button>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleCancelClick} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">Cancel</button>
                    <button onClick={() => onSave(editedNote)} className="bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2"><CheckIcon /> Save Note</button>
                </div>
            </div>

            <Modal isOpen={!!activeModal} onClose={closeModal} title={
                activeModal === 'audio' ? 'Record Audio' :
                activeModal === 'video' ? 'Record Video' :
                activeModal === 'camera' ? 'Take Photo' : ''
            }>
                {activeModal === 'audio' && <MediaRecorderComponent type="audio" onRecord={handleMediaRecord} />}
                {activeModal === 'video' && <MediaRecorderComponent type="video" onRecord={handleMediaRecord} />}
                {activeModal === 'camera' && <CameraCapture onCapture={handleCapture} />}
            </Modal>

            <Modal isOpen={isDiscardModalOpen} onClose={() => setIsDiscardModalOpen(false)} title="Discard Unsaved Changes?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        You have unsaved changes in this note. Are you sure you want to leave without saving?
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setIsDiscardModalOpen(false)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Keep Editing
                        </button>
                        <button onClick={onCancel} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg">
                            Discard
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};