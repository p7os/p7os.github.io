import React from 'react';

export const LinkifiedText: React.FC<{ text: string, className?: string }> = ({ text, className }) => {
    // Regex to find URLs in text
    const urlRegex = /(\b(?:https?|ftp|file):\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/ig;
    const parts = text.split(urlRegex);

    return (
        <p className={`whitespace-pre-wrap break-words text-[var(--text-color)] ${className || ''}`}>
            {parts.map((part, index) => {
                if (part && part.match(urlRegex)) {
                    return (
                        <a
                            href={part}
                            key={index}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--brand-link-color)] hover:underline"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {part}
                        </a>
                    );
                }
                return part;
            })}
        </p>
    );
};