<script setup>
import { Inbox } from 'lucide-vue-next'
defineProps({ run: Object })
</script>

<template>
  <div>
    <div class="row title"><h1>图片处理</h1><span class="tag">待接入</span></div>
    <section class="card box">
      <p>选择含子目录的图片文件夹，预览目标名称后输出副本，保留原图。</p>
      <div class="row wrap">
        <button disabled>选择文件夹</button>
        <button disabled>识别与选图</button>
        <button disabled>预览映射</button>
        <button disabled>执行重命名</button>
      </div>
      <div class="row wrap categories"><span class="tag" v-for="s in ['主图 yz','颜色图 yc','海报 ya','模特展示 yo','面料 yk','商品指数 yb','配件 o']" :key="s">{{ s }}</span></div>
      <div class="scroll">
        <table><thead><tr><th>原图</th><th>相对路径</th><th>识别特征</th><th>目标文件名</th><th>选图原因</th><th>状态</th></tr></thead>
        </table>
      </div>
      <div class="empty"><Inbox />业务接口待接入</div>
    </section>
  </div>
</template>
