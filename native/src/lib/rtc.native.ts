// WebRTC for the in-app OENOD Meet room (iPhone and Android): camera, microphone, peer connections, the video view,
// and the call audio (speaker or earpiece, screen kept on) through InCallManager.
import { mediaDevices, MediaStream, RTCIceCandidate, RTCPeerConnection, RTCSessionDescription, RTCView } from 'react-native-webrtc';
import InCallManager from 'react-native-incall-manager';
import { onPhone, phoneLive } from './phone';

export const View = RTCView as any;
export const getUserMedia = (c: any): Promise<any> => mediaDevices.getUserMedia(c);
export const stream = (tracks: any[]) => new MediaStream(tracks);
export const peer = (cfg: any) => new RTCPeerConnection(cfg) as any;
export const desc = (d: { type: string; sdp: string }) => new RTCSessionDescription(d as any);
export const cand = (c: any) => new RTCIceCandidate(c);
export const stop = (t: any) => { try { t?.stop(); } catch { /* stopped */ } };
// 5.4.1: when a phone call is up (Video button on a call), the phone call owns the audio. Starting or stopping
// InCallManager here would take the sound away from it, so the room only keeps the screen on. When the phone
// call hangs up while the room is open, the room takes the audio over so the video call keeps its sound.
let roomOn = false; let owned = false; let spk = true;
const own = () => { try { InCallManager.start({ media: 'video' }); InCallManager.setForceSpeakerphoneOn(spk); owned = true; } catch { /* ignore */ } };
onPhone(() => { if (roomOn && !owned && !phoneLive()) own(); });
export function audioStart(speakerOn: boolean) {
  roomOn = true; spk = speakerOn;
  try { InCallManager.setKeepScreenOn(true); } catch { /* ignore */ }
  if (!phoneLive()) own();
}
export function speaker(on: boolean) { spk = on; if (!owned) return; try { InCallManager.setForceSpeakerphoneOn(on); } catch { /* ignore */ } }
export function audioStop() { roomOn = false; try { InCallManager.setKeepScreenOn(false); if (owned) InCallManager.stop(); } catch { /* ignore */ } owned = false; }
