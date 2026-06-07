#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import sqlite3
import json
import time

conn = sqlite3.connect('data/trips.db')

new_trips = [
    {
        'id': 'trip-manual-family-001',
        'title': '奥林匹克森林公园→西贝→欢乐星球，这个亲子组合太省心',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'plan': {
            'theme': '森林·莜面·星球',
            'user_input': '周末带4岁孩子去奥林匹克森林公园，中午吃西贝莜面村，下午去欢乐星球室内游乐园',
            'intent': {'scene': 'family'},
            'timeline': [
                {'start_time': '09:00', 'end_time': '11:30', 'poi': {'name': '奥林匹克森林公园', 'category_l2': '公园', 'district': '朝阳区'}},
                {'start_time': '12:00', 'end_time': '14:00', 'poi': {'name': '西贝莜面村(西单店)', 'category_l2': '西北菜', 'district': '西城区'}},
                {'start_time': '14:30', 'end_time': '17:00', 'poi': {'name': '欢乐星球室内游乐园', 'category_l2': '游乐园', 'district': '丰台区'}},
            ],
            'total_cost': 380,
        },
        'exec_result': {'state': 'done', 'receipts': [{'poi_name': '奥林匹克森林公园', 'order_no': 'P20240607001', 'status': 'confirmed'}, {'poi_name': '西贝莜面村(西单店)', 'order_no': 'X20240607002', 'status': 'confirmed'}, {'poi_name': '欢乐星球室内游乐园', 'order_no': 'H20240607003', 'status': 'confirmed'}]},
        'im_payload': {'title': '森林·莜面·星球', 'summary': '带娃放电+安心吃饭+室内乐园，一条线全搞定'},
        'receipts': [{'poi_name': '奥林匹克森林公园', 'order_no': 'P20240607001', 'status': 'confirmed'}, {'poi_name': '西贝莜面村(西单店)', 'order_no': 'X20240607002', 'status': 'confirmed'}, {'poi_name': '欢乐星球室内游乐园', 'order_no': 'H20240607003', 'status': 'confirmed'}],
    },
    {
        'id': 'trip-manual-dating-001',
        'title': 'teamLab→花厨→单立人，约会仪式感直接拉满',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'plan': {
            'theme': '光影·花厨·笑声',
            'user_input': '情侣约会，先去teamLab无相艺术空间看展，中午吃花厨国贸店，晚上去听单立人脱口秀',
            'intent': {'scene': 'dating'},
            'timeline': [
                {'start_time': '10:00', 'end_time': '12:00', 'poi': {'name': 'teamLab无相艺术空间', 'category_l2': '展览', 'district': '朝阳区'}},
                {'start_time': '12:30', 'end_time': '14:30', 'poi': {'name': '花厨(国贸店)', 'category_l2': '西餐', 'district': '朝阳区'}},
                {'start_time': '19:30', 'end_time': '21:30', 'poi': {'name': '单立人脱口秀', 'category_l2': '脱口秀', 'district': '东城区'}},
            ],
            'total_cost': 650,
        },
        'exec_result': {'state': 'done', 'receipts': [{'poi_name': 'teamLab无相艺术空间', 'order_no': 'T20240607004', 'status': 'confirmed'}, {'poi_name': '花厨(国贸店)', 'order_no': 'H20240607005', 'status': 'confirmed'}, {'poi_name': '单立人脱口秀', 'order_no': 'D20240607006', 'status': 'confirmed'}]},
        'im_payload': {'title': '光影·花厨·笑声', 'summary': '从光影艺术到浪漫西餐，再用笑声收尾，完美约会三连'},
        'receipts': [{'poi_name': 'teamLab无相艺术空间', 'order_no': 'T20240607004', 'status': 'confirmed'}, {'poi_name': '花厨(国贸店)', 'order_no': 'H20240607005', 'status': 'confirmed'}, {'poi_name': '单立人脱口秀', 'order_no': 'D20240607006', 'status': 'confirmed'}],
    },
    {
        'id': 'trip-manual-social-001',
        'title': '什刹海→胡大→纯K，朋友局的正确打开方式',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'plan': {
            'theme': '胡同·麻辣·K歌',
            'user_input': '今晚朋友聚餐，先去什刹海胡同Citywalk，然后吃胡大饭馆簋街总店，最后去纯K工体店唱歌',
            'intent': {'scene': 'social'},
            'timeline': [
                {'start_time': '17:00', 'end_time': '18:30', 'poi': {'name': '什刹海胡同Citywalk', 'category_l2': 'citywalk', 'district': '西城区'}},
                {'start_time': '19:00', 'end_time': '21:00', 'poi': {'name': '胡大饭馆(簋街总店)', 'category_l2': '川菜', 'district': '东城区'}},
                {'start_time': '21:30', 'end_time': '23:30', 'poi': {'name': '纯K(工体店)', 'category_l2': 'KTV', 'district': '朝阳区'}},
            ],
            'total_cost': 420,
        },
        'exec_result': {'state': 'done', 'receipts': [{'poi_name': '什刹海胡同Citywalk', 'order_no': 'S20240607007', 'status': 'confirmed'}, {'poi_name': '胡大饭馆(簋街总店)', 'order_no': 'H20240607008', 'status': 'confirmed'}, {'poi_name': '纯K(工体店)', 'order_no': 'C20240607009', 'status': 'confirmed'}]},
        'im_payload': {'title': '胡同·麻辣·K歌', 'summary': '从胡同漫步到麻辣小龙虾，最后用K歌释放，朋友局的标准流程'},
        'receipts': [{'poi_name': '什刹海胡同Citywalk', 'order_no': 'S20240607007', 'status': 'confirmed'}, {'poi_name': '胡大饭馆(簋街总店)', 'order_no': 'H20240607008', 'status': 'confirmed'}, {'poi_name': '纯K(工体店)', 'order_no': 'C20240607009', 'status': 'confirmed'}],
    },
    {
        'id': 'trip-manual-solo-001',
        'title': '香山→Wagas→陶艺时光，一个人也能过出质感',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'plan': {
            'theme': '山间·轻食·泥土',
            'user_input': '一个人周末去香山公园爬山，中午吃Wagas中关村店，下午去陶艺时光手工坊做陶瓷',
            'intent': {'scene': 'solo'},
            'timeline': [
                {'start_time': '08:30', 'end_time': '11:00', 'poi': {'name': '香山公园(免费区域)', 'category_l2': '爬山', 'district': '海淀区'}},
                {'start_time': '12:00', 'end_time': '13:30', 'poi': {'name': 'Wagas(中关村店)', 'category_l2': '轻食', 'district': '海淀区'}},
                {'start_time': '14:00', 'end_time': '17:00', 'poi': {'name': '陶艺时光手工坊', 'category_l2': '手工坊', 'district': '西城区'}},
            ],
            'total_cost': 280,
        },
        'exec_result': {'state': 'done', 'receipts': [{'poi_name': '香山公园(免费区域)', 'order_no': 'X20240607010', 'status': 'confirmed'}, {'poi_name': 'Wagas(中关村店)', 'order_no': 'W20240607011', 'status': 'confirmed'}, {'poi_name': '陶艺时光手工坊', 'order_no': 'T20240607012', 'status': 'confirmed'}]},
        'im_payload': {'title': '山间·轻食·泥土', 'summary': '爬山、吃草、玩泥巴，一个人的周末也可以很丰富'},
        'receipts': [{'poi_name': '香山公园(免费区域)', 'order_no': 'X20240607010', 'status': 'confirmed'}, {'poi_name': 'Wagas(中关村店)', 'order_no': 'W20240607011', 'status': 'confirmed'}, {'poi_name': '陶艺时光手工坊', 'order_no': 'T20240607012', 'status': 'confirmed'}],
    },
]

for trip in new_trips:
    conn.execute('DELETE FROM trips WHERE id = ?', (trip['id'],))
    conn.execute('''
        INSERT INTO trips (id, title, timestamp, plan, exec_result, im_payload, receipts)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (
        trip['id'], trip['title'], trip['timestamp'],
        json.dumps(trip['plan'], ensure_ascii=False),
        json.dumps(trip['exec_result'], ensure_ascii=False),
        json.dumps(trip['im_payload'], ensure_ascii=False),
        json.dumps(trip['receipts'], ensure_ascii=False),
    ))

conn.commit()
conn.close()
print('done')
