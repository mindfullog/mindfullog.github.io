export const transcript = (a, b) => [a, b].sort().join('|');

export function fingerprint(sdp) {
    const found = /^a=fingerprint:(\S+) (\S+)/m.exec(sdp ?? '');
    if (!found) throw new Error('No fingerprint in SDP');
    return `${found[1].toLowerCase()} ${found[2].toUpperCase()}`;
}

// The transcript of both DTLS fingerprints of an RTCPeerConnection. Both ends compute the same string.
export const connectionTranscript = connection => transcript(fingerprint(connection.localDescription.sdp), fingerprint(connection.remoteDescription.sdp));
