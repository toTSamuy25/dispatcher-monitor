from fastapi import WebSocket


class WSManager:
    def __init__(self):
        self.active_connections = set()

    async def connect(self, websocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket):
        self.active_connections.discard(websocket)

    async def broadcast_log(self, log_data):
        stale = []
        payload = {"type": "log", "data": log_data}

        for ws in list(self.active_connections):
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)

        for ws in stale:
            self.disconnect(ws)


ws_manager = WSManager()