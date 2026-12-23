// ===================================================
// ファイル名: transitService.js
// 作成日: 2026/09/30
// 作成者: ゴンザガ　ウェイン
// 概要: 交通(駅・バス停)時刻表APIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

/** 登録されている駅/バス停の一覧 (時刻データなし) */
export function getStops(signal) {
    return apiClient.get("/transit/stops", { signal }).then(({ data }) => data);
}

/** 1つの駅/バス停の全時刻表 */
export function getStop(id, signal) {
    return apiClient.get(`/transit/stops/${encodeURIComponent(id)}`, { signal }).then(({ data }) => data);
}

/** Manager and above: adds or replaces the stops of one timetable file ({ version: 2, stops: [...] }). Resolves to { saved: [ids] }. */
export function uploadStops(file) {
    return apiClient.put("/transit/stops", file).then(({ data }) => data);
}

/** Manager and above: removes a stop of the active network. */
export function deleteStop(id) {
    return apiClient.delete(`/transit/stops/${encodeURIComponent(id)}`).then(({ data }) => data);
}
